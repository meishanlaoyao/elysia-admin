import type { IRouteModule } from '@/types/route';
import { GenerateDto, ExecuteSqlDto, RecordUpdateDto, RecordIdDto, RecordListDto, SchemaNameDto } from './dto';
import {
    listSchemas,
    getSchemaDetail,
    getMeta,
    preview,
    write,
    download,
    pushDb,
    executeSql,
    findRecords,
    findOneRecord,
    saveRecord,
    updateRecord,
    removeRecord,
} from './handle';

const DevCodegenModule: IRouteModule = {
    tags: '代码生成',
    stages: ['development'],
    routes: [
        {
            url: '/dev/codegen/schemas',
            method: 'get',
            summary: '可用Schema列表',
            handle: listSchemas,
        },
        {
            url: '/dev/codegen/schema/:name',
            method: 'get',
            summary: 'Schema字段详情',
            dto: SchemaNameDto,
            handle: getSchemaDetail,
        },
        {
            url: '/dev/codegen/meta',
            method: 'get',
            summary: '生成向导元数据',
            handle: getMeta,
        },
        {
            url: '/dev/codegen/preview',
            method: 'post',
            summary: '预览生成代码',
            dto: GenerateDto,
            handle: preview,
        },
        {
            url: '/dev/codegen/write',
            method: 'post',
            summary: '写入生成代码',
            dto: GenerateDto,
            handle: write,
        },
        {
            url: '/dev/codegen/download',
            method: 'post',
            summary: '打包下载生成代码',
            dto: GenerateDto,
            handle: download,
        },
        {
            url: '/dev/codegen/push-db',
            method: 'post',
            summary: '执行db:push同步Schema',
            handle: pushDb,
        },
        {
            url: '/dev/codegen/execute-sql',
            method: 'post',
            summary: '执行菜单SQL',
            dto: ExecuteSqlDto,
            handle: executeSql,
        },
        {
            url: '/dev/codegen/records',
            method: 'get',
            summary: '生成记录列表',
            dto: RecordListDto,
            handle: findRecords,
        },
        {
            url: '/dev/codegen/record/:id',
            method: 'get',
            summary: '生成记录详情',
            dto: RecordIdDto,
            handle: findOneRecord,
        },
        {
            url: '/dev/codegen/record',
            method: 'post',
            summary: '保存生成记录',
            dto: GenerateDto,
            handle: saveRecord,
        },
        {
            url: '/dev/codegen/record',
            method: 'put',
            summary: '修改生成记录',
            dto: RecordUpdateDto,
            handle: updateRecord,
        },
        {
            url: '/dev/codegen/record/:ids',
            method: 'delete',
            summary: '删除生成记录',
            handle: removeRecord,
        },
    ],
};

export default DevCodegenModule;