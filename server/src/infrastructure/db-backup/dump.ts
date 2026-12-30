import {
    chmodSync,
    existsSync,
    mkdirSync,
    readdirSync,
    renameSync,
    statSync,
    unlinkSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import postgres from 'postgres';
import config from '@/config';
import { logger } from '@/shared/logger';

const BATCH_SIZE = 200;
const BATCH_SLEEP_MS = 50;
const TABLE_SLEEP_MS = 100;

let currentTmpPath: string | undefined;

function backupDirPath(): string {
    return resolve(process.cwd(), config.backup.dir);
}

function backupDbName(): string {
    return safeFsName(config.pg.database);
}

/**
 * 删除当前库未完成的备份临时文件
 * @returns 删除的文件数量
 */
export function CleanupIncompleteBackups(): number {
    const backupDir = backupDirPath();
    if (!existsSync(backupDir)) return 0;
    const prefix = `${backupDbName()}-`;
    let removed = 0;
    for (const name of readdirSync(backupDir)) {
        if (!name.startsWith(prefix) || !name.endsWith('.sql.tmp')) continue;
        const file = join(backupDir, name);
        try {
            unlinkSync(file);
            removed += 1;
            logger.info(`删除未完成备份 ${file}`);
        } catch (err) {
            logger.warn(`删除未完成备份失败 ${file}`, {
                error: err instanceof Error ? err.message : String(err),
            });
        }
    }
    return removed;
}

function createBackupClient() {
    return postgres({
        host: config.pg.host,
        port: config.pg.port,
        username: config.pg.username,
        password: config.pg.password,
        database: config.pg.database,
        max: 1,
        idle_timeout: config.pg.idle_timeout,
        connect_timeout: config.pg.connect_timeout,
        ssl: config.pg.ssl,
        onnotice: () => { },
    });
}

function cleanupCurrentTmp(): void {
    if (!currentTmpPath || !existsSync(currentTmpPath)) return;
    try {
        unlinkSync(currentTmpPath);
    } catch {
        /* ignore */
    }
}

process.on('exit', cleanupCurrentTmp);

type SqlConn = {
    unsafe: (query: string) => Promise<Record<string, unknown>[]>;
};

type TableInfo = { schema: string; name: string; oid: number; persistence: string };
type ColumnInfo = {
    name: string;
    type: string;
    notNull: boolean;
    default: string | null;
    identity: string;
    generated: string;
};

function pad(n: number, w = 2): string {
    return String(n).padStart(w, '0');
};

function backupStamp(d = new Date()): string {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

function ensurePrivateDir(dir: string): void {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
        chmodSync(dir, 0o700);
    } catch {
        /* windows */
    }
};

function ensurePrivateFile(path: string): void {
    try {
        chmodSync(path, 0o600);
    } catch {
        /* windows */
    }
};

function safeFsName(name: string): string {
    if (!name || name === '.' || name === '..') {
        throw new Error('非法数据库名');
    };
    if (name.includes('\0') || /[\\/]/.test(name)) {
        throw new Error(`非法数据库名: ${name}`);
    };
    if (!/^[\w.-]+$/.test(name)) {
        throw new Error(`非法数据库名: ${name}`);
    };
    return name;
};

function quoteIdent(name: string): string {
    return `"${name.replace(/"/g, '""')}"`;
};

function qualify(schema: string, name: string): string {
    return `${quoteIdent(schema)}.${quoteIdent(name)}`;
};

function sqlString(value: string): string {
    return `'${value.replace(/'/g, "''")}'`;
};

function rowValue(row: Record<string, unknown>, col: string): unknown {
    if (Object.prototype.hasOwnProperty.call(row, col)) return row[col];
    const found = Object.keys(row).find((key) => key.toLowerCase() === col.toLowerCase());
    return found ? row[found] : null;
};

function sqlLiteral(value: unknown): string {
    if (value === null || value === undefined) return 'NULL';
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    if (typeof value === 'bigint') return `${value}`;
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
    if (value instanceof Date) return `${sqlString(value.toISOString())}::timestamptz`;
    if (value instanceof Uint8Array) {
        const hex = Array.from(value, (b) => b.toString(16).padStart(2, '0')).join('');
        return `E'\\\\x${hex}'::bytea`;
    };
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
        return `E'\\\\x${value.toString('hex')}'::bytea`;
    };
    if (Array.isArray(value)) return `ARRAY[${value.map(sqlLiteral).join(', ')}]`;
    if (typeof value === 'object') return `${sqlString(JSON.stringify(value))}::jsonb`;
    return sqlString(String(value));
};

class SqlWriter {
    private sink: ReturnType<ReturnType<typeof Bun.file>['writer']>;

    constructor(path: string) {
        ensurePrivateDir(dirname(path));
        this.sink = Bun.file(path).writer();
    }

    writeln(text = ''): void {
        this.sink.write(`${text}\n`);
    }

    async flush(): Promise<void> {
        await this.sink.flush();
    }

    async close(): Promise<void> {
        await this.sink.end();
    }
}

async function tuneSession(sql: SqlConn): Promise<void> {
    await sql.unsafe(`SET application_name = 'pg-backup'`);
    await sql.unsafe(`SET max_parallel_workers_per_gather = 0`);
    await sql.unsafe(`SET work_mem = '4MB'`);
    await sql.unsafe(`SET statement_timeout = 0`);
    await sql.unsafe(`SET idle_in_transaction_session_timeout = 0`);
    await sql.unsafe(`SET lock_timeout = '10s'`);
    await sql.unsafe(`SET default_transaction_read_only = on`);
};

async function listSchemas(sql: SqlConn): Promise<string[]> {
    const rows = await sql.unsafe(`
    SELECT nspname
    FROM pg_namespace
    WHERE nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
      AND nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
    ORDER BY nspname
  `);
    return rows.map((row) => String(row.nspname));
};

async function listExtensions(sql: SqlConn): Promise<{ name: string; schema: string }[]> {
    const rows = await sql.unsafe(`
    SELECT e.extname AS name, n.nspname AS schema
    FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname <> 'plpgsql'
    ORDER BY e.extname
  `);
    return rows.map((row) => ({ name: String(row.name), schema: String(row.schema) }));
};

async function listEnums(sql: SqlConn): Promise<{ schema: string; name: string; labels: string[] }[]> {
    const rows = await sql.unsafe(`
    SELECT n.nspname AS schema, t.typname AS name,
           array_agg(e.enumlabel ORDER BY e.enumsortorder) AS labels
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_depend d
        JOIN pg_extension x ON x.oid = d.refobjid
        WHERE d.objid = t.oid AND d.deptype = 'e'
      )
    GROUP BY n.nspname, t.typname
    ORDER BY n.nspname, t.typname
  `);
    return rows.map((row) => ({
        schema: String(row.schema),
        name: String(row.name),
        labels: Array.isArray(row.labels) ? row.labels.map(String) : [],
    }));
};

async function listTables(sql: SqlConn): Promise<TableInfo[]> {
    const rows = await sql.unsafe(`
    SELECT n.nspname AS schema, c.relname AS name, c.oid, c.relpersistence AS persistence
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
    ORDER BY n.nspname, c.relname
  `);
    return rows.map((row) => ({
        schema: String(row.schema),
        name: String(row.name),
        oid: Number(row.oid),
        persistence: String(row.persistence),
    }));
};

async function listColumns(sql: SqlConn, oid: number): Promise<ColumnInfo[]> {
    const rows = await sql.unsafe(`
    SELECT
      a.attname AS name,
      pg_catalog.format_type(a.atttypid, a.atttypmod) AS type,
      a.attnotnull AS "notNull",
      pg_get_expr(ad.adbin, ad.adrelid) AS "default",
      a.attidentity AS identity,
      a.attgenerated AS generated
    FROM pg_attribute a
    LEFT JOIN pg_attrdef ad ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
    WHERE a.attrelid = ${Number(oid)}
      AND a.attnum > 0
      AND NOT a.attisdropped
    ORDER BY a.attnum
  `);
    return rows.map((row) => ({
        name: String(row.name),
        type: String(row.type),
        notNull: Boolean(row.notNull),
        default: row.default == null ? null : String(row.default),
        identity: String(row.identity ?? ''),
        generated: String(row.generated ?? ''),
    }));
};

async function listSequences(sql: SqlConn): Promise<{ schema: string; name: string }[]> {
    const rows = await sql.unsafe(`
    SELECT n.nspname AS schema, c.relname AS name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'S'
      AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
    ORDER BY n.nspname, c.relname
  `);
    return rows.map((row) => ({ schema: String(row.schema), name: String(row.name) }));
};

function formatCreateTable(table: TableInfo, columns: ColumnInfo[]): string {
    const rel = table.persistence === 'u' ? 'UNLOGGED TABLE' : 'TABLE';
    const lines = columns.map((col) => {
        let line = `  ${quoteIdent(col.name)} ${col.type}`;
        if (col.identity === 'a') line += ' GENERATED ALWAYS AS IDENTITY';
        else if (col.identity === 'd') line += ' GENERATED BY DEFAULT AS IDENTITY';
        else if (col.generated === 's' && col.default) {
            line += ` GENERATED ALWAYS AS (${col.default}) STORED`;
        } else if (col.default) {
            line += ` DEFAULT ${col.default}`;
        }
        if (col.notNull && col.identity !== 'a' && col.identity !== 'd') line += ' NOT NULL';
        return line;
    });
    return `CREATE ${rel} ${qualify(table.schema, table.name)} (\n${lines.join(',\n')}\n);`;
};

async function dumpTableData(
    sql: SqlConn,
    writer: SqlWriter,
    table: TableInfo,
    columns: ColumnInfo[],
): Promise<number> {
    const insertCols = columns.filter((col) => col.generated !== 's');
    if (insertCols.length === 0) return 0;

    const colList = insertCols.map((col) => quoteIdent(col.name)).join(', ');
    const selectList = insertCols.map((col) => quoteIdent(col.name)).join(', ');
    const qualified = qualify(table.schema, table.name);
    const hasIdentity = insertCols.some((col) => col.identity === 'a' || col.identity === 'd');
    const overriding = hasIdentity ? ' OVERRIDING SYSTEM VALUE' : '';

    let offset = 0;
    let total = 0;

    while (true) {
        const rows = await sql.unsafe(
            `SELECT ${selectList} FROM ${qualified} ORDER BY ctid LIMIT ${BATCH_SIZE} OFFSET ${offset}`,
        );
        if (!rows.length) break;

        const values = rows
            .map((row) => {
                const parts = insertCols.map((col) => sqlLiteral(rowValue(row, col.name)));
                return `(${parts.join(', ')})`;
            })
            .join(',\n');

        writer.writeln(
            `INSERT INTO ${qualified} (${colList})${overriding} VALUES\n${values};`,
        );
        total += rows.length;
        offset += rows.length;
        await writer.flush();
        if (rows.length < BATCH_SIZE) break;
        await Bun.sleep(BATCH_SLEEP_MS);
    };

    return total;
};

function pruneBackups(backupDir: string, dbName: string, keepFile: string): void {
    const prefix = `${safeFsName(dbName)}-`;
    const files = readdirSync(backupDir)
        .filter((name) => name.startsWith(prefix) && name.endsWith('.sql'))
        .map((name) => join(backupDir, name))
        .sort();
    while (files.length > config.backup.keep) {
        const oldest = files.shift();
        if (!oldest || oldest === keepFile) continue;
        try {
            unlinkSync(oldest);
            logger.info(`删除旧备份 ${oldest}`);
        } catch (err) {
            logger.warn(`删除旧备份失败 ${oldest}`, {
                error: err instanceof Error ? err.message : String(err),
            });
        };
    };
};

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * 将当前应用库导出为可恢复的 .sql 文件（不依赖 pg_dump）
 * @returns 生成的备份文件绝对路径
 */
export async function DumpCurrentDatabase(): Promise<string> {
    const dbName = backupDbName();
    const backupDir = backupDirPath();
    ensurePrivateDir(backupDir);
    CleanupIncompleteBackups();

    const startedAt = new Date();
    const tmpPath = join(backupDir, `${dbName}-${backupStamp(startedAt)}.sql.tmp`);
    const finalPath = join(backupDir, `${dbName}-${backupStamp(startedAt)}.sql`);
    if (existsSync(tmpPath)) unlinkSync(tmpPath);
    currentTmpPath = tmpPath;
    const client = createBackupClient();
    const sql = client as unknown as SqlConn;
    const writer = new SqlWriter(tmpPath);
    try {
        await tuneSession(sql);
        writer.writeln(`-- PostgreSQL backup`);
        writer.writeln(`-- database: ${dbName}`);
        writer.writeln(`-- created: ${startedAt.toISOString()}`);
        writer.writeln(`SET statement_timeout = 0;`);
        writer.writeln(`SET lock_timeout = 0;`);
        writer.writeln(`SET client_encoding = 'UTF8';`);
        writer.writeln(`SET standard_conforming_strings = on;`);
        writer.writeln(`SET check_function_bodies = false;`);
        writer.writeln(`SET xmloption = content;`);
        writer.writeln(`SET client_min_messages = warning;`);
        writer.writeln(`SET row_security = off;`);
        writer.writeln();
        const schemas = await listSchemas(sql);
        for (const schema of schemas) {
            if (schema === 'public') continue;
            writer.writeln(`CREATE SCHEMA IF NOT EXISTS ${quoteIdent(schema)};`);
        };
        if (schemas.some((schema) => schema !== 'public')) writer.writeln();
        const extensions = await listExtensions(sql);
        for (const ext of extensions) {
            writer.writeln(
                `CREATE EXTENSION IF NOT EXISTS ${quoteIdent(ext.name)} WITH SCHEMA ${quoteIdent(ext.schema)};`,
            );
        };
        if (extensions.length) writer.writeln();
        const enums = await listEnums(sql);
        for (const en of enums) {
            const labels = en.labels.map((label) => sqlString(label)).join(', ');
            writer.writeln(`CREATE TYPE ${qualify(en.schema, en.name)} AS ENUM (${labels});`);
        };
        if (enums.length) writer.writeln();
        const sequences = await listSequences(sql);
        for (const seq of sequences) {
            const meta = await sql.unsafe(`
        SELECT seqstart::text AS seqstart,
               seqincrement::text AS seqincrement,
               seqmax::text AS seqmax,
               seqmin::text AS seqmin,
               seqcache::text AS seqcache,
               seqcycle
        FROM pg_sequence
        WHERE seqrelid = ${sqlString(`${seq.schema}.${seq.name}`)}::regclass
      `);
            const m = meta[0] || {
                seqstart: '1',
                seqincrement: '1',
                seqmax: '9223372036854775807',
                seqmin: '1',
                seqcache: '1',
                seqcycle: false,
            };
            writer.writeln(
                `CREATE SEQUENCE IF NOT EXISTS ${qualify(seq.schema, seq.name)} START WITH ${m.seqstart} INCREMENT BY ${m.seqincrement} MINVALUE ${m.seqmin} MAXVALUE ${m.seqmax} CACHE ${m.seqcache}${m.seqcycle ? ' CYCLE' : ' NO CYCLE'};`,
            );
        };
        if (sequences.length) writer.writeln();
        const tables = await listTables(sql);
        logger.info(`数据库备份：${dbName} 共 ${tables.length} 张表`);
        const tableColumns = new Map<string, ColumnInfo[]>();
        for (const table of tables) {
            const columns = await listColumns(sql, table.oid);
            tableColumns.set(`${table.schema}.${table.name}`, columns);
            writer.writeln(formatCreateTable(table, columns));
            writer.writeln();
        };
        writer.writeln(`-- data`);
        for (const table of tables) {
            const columns = tableColumns.get(`${table.schema}.${table.name}`) || [];
            const rows = await dumpTableData(sql, writer, table, columns);
            logger.info(`数据库备份：表 ${table.schema}.${table.name} ${rows} 行`);
            await Bun.sleep(TABLE_SLEEP_MS);
        };
        writer.writeln();
        for (const seq of sequences) {
            const q = qualify(seq.schema, seq.name);
            const state = await sql.unsafe(`SELECT last_value, is_called FROM ${q}`);
            if (state[0]) {
                writer.writeln(
                    `SELECT pg_catalog.setval(${sqlString(`${seq.schema}.${seq.name}`)}::regclass, ${state[0].last_value}, ${state[0].is_called ? 'true' : 'false'});`,
                );
            };
        };
        if (sequences.length) writer.writeln();
        const owned = await sql.unsafe(`
      SELECT
        ns.nspname AS seq_schema,
        s.relname AS seq_name,
        nt.nspname AS table_schema,
        t.relname AS table_name,
        a.attname AS column_name
      FROM pg_class s
      JOIN pg_namespace ns ON ns.oid = s.relnamespace
      JOIN pg_depend d ON d.objid = s.oid AND d.classid = 'pg_class'::regclass AND d.deptype = 'a'
      JOIN pg_class t ON t.oid = d.refobjid
      JOIN pg_namespace nt ON nt.oid = t.relnamespace
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
      WHERE s.relkind = 'S'
        AND ns.nspname NOT IN ('pg_catalog', 'information_schema')
        AND ns.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
    `);
        for (const row of owned) {
            writer.writeln(
                `ALTER SEQUENCE ${qualify(String(row.seq_schema), String(row.seq_name))} OWNED BY ${qualify(String(row.table_schema), String(row.table_name))}.${quoteIdent(String(row.column_name))};`,
            );
        }
        if (owned.length) writer.writeln();
        const functions = await sql.unsafe(`
      SELECT pg_get_functiondef(p.oid) AS def
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
        AND p.prokind IN ('f', 'p')
        AND NOT EXISTS (
          SELECT 1
          FROM pg_depend d
          JOIN pg_extension e ON e.oid = d.refobjid
          WHERE d.objid = p.oid AND d.deptype = 'e'
        )
      ORDER BY n.nspname, p.proname
    `);
        for (const row of functions) {
            if (row.def) writer.writeln(`${row.def};`);
        };
        if (functions.length) writer.writeln();
        const views = await sql.unsafe(`
      SELECT n.nspname AS schema, c.relname AS name, pg_get_viewdef(c.oid, true) AS def
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind = 'v'
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
      ORDER BY n.nspname, c.relname
    `);
        for (const row of views) {
            writer.writeln(`CREATE OR REPLACE VIEW ${qualify(String(row.schema), String(row.name))} AS\n${row.def};`);
        };
        if (views.length) writer.writeln();
        const indexes = await sql.unsafe(`
      SELECT pg_get_indexdef(i.indexrelid) AS def
      FROM pg_index i
      JOIN pg_class tc ON tc.oid = i.indrelid
      JOIN pg_namespace n ON n.oid = tc.relnamespace
      WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
        AND NOT EXISTS (
          SELECT 1 FROM pg_constraint co
          WHERE co.conindid = i.indexrelid AND co.contype IN ('p', 'u', 'x')
        )
      ORDER BY pg_get_indexdef(i.indexrelid)
    `);
        for (const row of indexes) {
            writer.writeln(`${row.def};`);
        };
        if (indexes.length) writer.writeln();
        const constraints = await sql.unsafe(`
      SELECT n.nspname AS schema, rel.relname AS name, con.conname,
             pg_get_constraintdef(con.oid, true) AS def
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = rel.relnamespace
      WHERE con.contype IN ('p', 'u', 'c', 'f')
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
        AND rel.relkind = 'r'
      ORDER BY CASE con.contype WHEN 'p' THEN 1 WHEN 'u' THEN 2 WHEN 'c' THEN 3 WHEN 'f' THEN 4 ELSE 5 END,
               n.nspname, rel.relname, con.conname
    `);
        for (const row of constraints) {
            writer.writeln(
                `ALTER TABLE ONLY ${qualify(String(row.schema), String(row.name))} ADD CONSTRAINT ${quoteIdent(String(row.conname))} ${row.def};`,
            );
        };
        if (constraints.length) writer.writeln();
        const triggers = await sql.unsafe(`
      SELECT pg_get_triggerdef(t.oid, true) AS def
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE NOT t.tgisinternal
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
      ORDER BY n.nspname, c.relname, t.tgname
    `);
        for (const row of triggers) {
            writer.writeln(`${row.def};`);
        };
        await writer.close();
        if (existsSync(finalPath)) unlinkSync(finalPath);
        renameSync(tmpPath, finalPath);
        ensurePrivateFile(finalPath);
        const bytes = statSync(finalPath).size;
        pruneBackups(backupDir, dbName, finalPath);
        currentTmpPath = undefined;
        logger.info(`数据库备份成功 表=${tables.length} 大小=${formatBytes(bytes)} 路径=${finalPath}`);
        return finalPath;
    } catch (err) {
        try {
            await writer.close();
        } catch {
            /* ignore */
        };
        cleanupCurrentTmp();
        currentTmpPath = undefined;
        throw err;
    } finally {
        try {
            await client.end({ timeout: 5 });
        } catch {
            /* ignore */
        };
    };
};