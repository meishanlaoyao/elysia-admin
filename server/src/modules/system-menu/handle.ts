import type { AppContext } from '@/types/app-context';
import { and, eq } from 'drizzle-orm';
import { BaseResultData } from '@/core/result';
import {
    InsertOne,
    UpdateByKey,
    SoftDeleteByKeys,
    CreateQueryBuilder,
    FindAll,
    FindAllWithJoin,
} from '@/core/database/repository';
import { systemMenuSchema, systemMenuBtnSchema } from '@database/schema/system_menu';
import { systemRoleMenuSchema } from '@database/schema/system_role';
import { ListToTree } from '@/core/function';
import { WithCache } from '@/core/cache';
import { CacheEnum } from '@/constants/enum';
import { logServerError } from '@/shared/server-error';
import { Set as RedisSet, Get, Incr } from '@/core/database/redis';
import { GetRoleMenuIdsAndBtnIds } from '@/modules/system-role/handle';
import config from '@/config';

export async function createMenu(ctx: AppContext) {
    await InsertOne(systemMenuSchema, ctx);
    await invalidateAdminMenuCache();
    return BaseResultData.ok();
};

export async function createMenuBtn(ctx: AppContext) {
    await InsertOne(systemMenuBtnSchema, ctx);
    await invalidateAdminMenuCache();
    return BaseResultData.ok();
};

/**
 * 当前版本下的用户菜单缓存 key
 * @param userId 用户 ID
 * @returns Redis key
 */
export async function GetAdminMenuCacheKey(userId: string): Promise<string> {
    const ver = await Get(CacheEnum.ADMIN_MENU_VER);
    const v = ver != null && ver !== '' ? String(ver) : '0';
    return `${CacheEnum.ADMIN_MENU}${userId}:${v}`;
};

export async function findSimple(ctx: AppContext) {
    const { userId } = (ctx as any)?.user;
    const cacheKey = await GetAdminMenuCacheKey(userId);
    const data = await WithCache(cacheKey, async () => loadUserMenuTree(userId));
    return BaseResultData.ok(data);
};

export async function findTree(ctx: AppContext) {
    const {
        title,
        path,
        enabledOnly,
    } = ctx.query;
    const onlyEnabled = String(enabledOnly) === 'true';
    const builder = CreateQueryBuilder(systemMenuSchema)
        .eq('delFlag', false)
        .like('title', title)
        .like('path', path);
    if (onlyEnabled) builder.eq('status', true);
    builder.join({
        joinSchema: systemMenuBtnSchema,
        fieldName: 'authList',
        foreignKey: 'menuId',
        primaryKey: 'menuId',
        defaultValue: [],
        where: onlyEnabled
            ? and(eq(systemMenuBtnSchema.delFlag, false), eq(systemMenuBtnSchema.status, true))
            : eq(systemMenuBtnSchema.delFlag, false),
        multiple: true
    });
    const data = await FindAllWithJoin(systemMenuSchema, builder);
    const tree = ListToTree(data, {
        idKey: 'menuId',
        parentKey: 'parentId',
        childrenKey: 'children',
        rootValue: 0,
        sortKey: 'sort',
    });
    return BaseResultData.ok(tree);
};

export async function updateMenu(ctx: AppContext) {
    await UpdateByKey(systemMenuSchema, 'menuId', ctx);
    await invalidateAdminMenuCache();
    return BaseResultData.ok();
};

export async function updateMenuBtn(ctx: AppContext) {
    await UpdateByKey(systemMenuBtnSchema, 'btnId', ctx);
    await invalidateAdminMenuCache();
    return BaseResultData.ok();
};

export async function removeMenu(ctx: AppContext) {
    await SoftDeleteByKeys(systemMenuSchema, 'menuId', ctx);
    await invalidateAdminMenuCache();
    return BaseResultData.ok();
};

export async function removeMenuBtn(ctx: AppContext) {
    await SoftDeleteByKeys(systemMenuBtnSchema, 'btnId', ctx);
    await invalidateAdminMenuCache();
    return BaseResultData.ok();
};

// 根据角色IDS获取菜单权限
export async function GetMenuPermissionByRoleIds(roleIds: number[]): Promise<string[]> {
    try {
        const roleMenuWhere = CreateQueryBuilder(systemRoleMenuSchema).in('roleId', roleIds).build();
        const roleMenu = await FindAll(systemRoleMenuSchema, roleMenuWhere);
        const menuBtnIds = new Set(roleMenu.map(item => item.menuBtnId).filter(id => id !== null));
        if (menuBtnIds.size === 0) return [];
        const menuBtnWhere = CreateQueryBuilder(systemMenuBtnSchema).in('btnId', [...menuBtnIds]).build();
        const menuBtns = await FindAll(systemMenuBtnSchema, menuBtnWhere);
        const permission = new Set(menuBtns.map(item => item.permission).filter(per => per !== null));
        if (permission.size) return [...permission];
        return [];
    }
    catch (error) {
        logServerError('根据角色IDS获取菜单权限失败', error);
        return [];
    }
};

// 把菜单列表转成后台生成菜单的树
export function handleMenuListToTree(
    menuList: typeof systemMenuSchema.$inferSelect[],
    menuBtnList?: typeof systemMenuBtnSchema.$inferSelect[]
) {
    if (!menuList || menuList.length === 0) return [];
    const menuBtnMap = new Map<number, Array<{ title: string; authMark: string }>>();
    if (menuBtnList && menuBtnList.length > 0) {
        for (const btn of menuBtnList) {
            if (btn.menuId) {
                const authList = menuBtnMap.get(btn.menuId);
                if (authList) {
                    authList.push({
                        title: btn.title || '',
                        authMark: btn.permission || ''
                    });
                } else {
                    menuBtnMap.set(btn.menuId, [{
                        title: btn.title || '',
                        authMark: btn.permission || ''
                    }]);
                }
            }
        }
    };
    const menuMap = new Map<number, any>();
    menuList.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    for (const menu of menuList) {
        const menuNode: any = {
            menuId: menu.menuId,
            name: menu.name,
            path: menu.path,
            component: menu.component,
            meta: { title: menu.title, }
        };
        if (menu.icon) menuNode.meta.icon = menu.icon;
        if (menu.keepAlive !== null && menu.keepAlive !== undefined) menuNode.meta.keepAlive = menu.keepAlive;
        if (menu.fixedTab) menuNode.meta.fixedTab = menu.fixedTab;
        if (menu.isHide) menuNode.meta.isHide = menu.isHide;
        if (menu.isHideTab) menuNode.meta.isHideTab = menu.isHideTab;
        if (menu.isFullPage) menuNode.meta.isFullPage = menu.isFullPage;
        if (menu.showBadge) menuNode.meta.showBadge = menu.showBadge;
        if (menu.showTextBadge) menuNode.meta.showTextBadge = menu.showTextBadge;
        if (menu.link) menuNode.meta.link = menu.link;
        if (menu.isIframe) menuNode.meta.isIframe = menu.isIframe;
        if (menu.activePath) menuNode.meta.activePath = menu.activePath;
        const authList = menuBtnMap.get(menu.menuId);
        if (authList) menuNode.meta.authList = authList;
        menuNode.children = [];
        menuMap.set(menu.menuId, menuNode);
    };
    const rootMenus: any[] = [];
    for (const menu of menuList) {
        const menuNode = menuMap.get(menu.menuId);
        if (menu.parentId === null || menu.parentId === undefined || menu.parentId === 0) {
            rootMenus.push(menuNode);
        } else {
            const parentNode = menuMap.get(menu.parentId);
            if (parentNode) parentNode.children.push(menuNode);
            else rootMenus.push(menuNode);
        };
    };
    for (const node of menuMap.values()) {
        if (node.children && node.children.length === 0) {
            delete node.children;
        }
    };
    return rootMenus;
};

// 刷新缓存菜单树
export async function RefreshRoutes(userId: string) {
    try {
        const data = await loadUserMenuTree(userId);
        const cacheKey = await GetAdminMenuCacheKey(userId);
        await RedisSet(cacheKey, data, config.app.baseCacheTime);
    } catch (error) {
        logServerError('刷新缓存菜单树失败', error);
        throw error;
    }
};

/** 补全菜单祖先链，保证子菜单能挂到树上 */
async function expandMenuIdsWithAncestors(authorizedMenuIds: number[]) {
    const authorizedSet = new Set(authorizedMenuIds);
    const allMenuIds = new Set(authorizedMenuIds);
    const parentMap = new Map<number, number | null>();
    const menuWhere = CreateQueryBuilder(systemMenuSchema).eq('delFlag', false).build();
    const allMenus = await FindAll(systemMenuSchema, menuWhere);
    for (const menu of allMenus) {
        const parentId = menu.parentId;
        parentMap.set(
            menu.menuId,
            parentId == null || parentId === 0 ? null : parentId
        );
    }
    for (const menuId of authorizedMenuIds) {
        let currentId: number | null = menuId;
        while (currentId != null) {
            const parentId = parentMap.get(currentId);
            if (parentId == null) break;
            allMenuIds.add(parentId);
            currentId = parentId;
        }
    }
    return { allMenuIds: [...allMenuIds], authorizedSet };
}

/** 未直接授权的祖先节点仅作路由容器，不在侧边栏展示 */
function markAutoIncludedAncestorsAsHidden(
    nodes: any[],
    authorizedSet: Set<number>
): any[] {
    return nodes.map(node => {
        const menuId = node.menuId as number | undefined;
        if (menuId != null && !authorizedSet.has(menuId)) {
            node.meta = { ...node.meta, isHide: true };
        }
        if (node.children?.length) {
            node.children = markAutoIncludedAncestorsAsHidden(node.children, authorizedSet);
        }
        return node;
    });
};

/** 加载用户可见菜单树（未删除且已启用） */
async function loadUserMenuTree(userId: string) {
    const { menuBtnIds, menuIds: authorizedMenuIds } = await GetRoleMenuIdsAndBtnIds(userId);
    if (!authorizedMenuIds.length) return [];
    const { allMenuIds, authorizedSet } = await expandMenuIdsWithAncestors(authorizedMenuIds);
    const menuWhere = CreateQueryBuilder(systemMenuSchema)
        .in('menuId', allMenuIds)
        .eq('delFlag', false)
        .eq('status', true)
        .build();
    const menuData = await FindAll(systemMenuSchema, menuWhere, { orderByColumn: 'sort', sortRule: 'desc', });
    const menuBtnBuilder = CreateQueryBuilder(systemMenuBtnSchema).eq('delFlag', false).eq('status', true);
    if (menuBtnIds.length) menuBtnBuilder.in('btnId', [...menuBtnIds]);
    const menuBtnData = menuBtnIds.length
        ? await FindAll(systemMenuBtnSchema, menuBtnBuilder.build())
        : [];
    const tree = handleMenuListToTree(menuData, menuBtnData);
    return markAutoIncludedAncestorsAsHidden(tree, authorizedSet);
};

/**
 * 失效全员侧边栏菜单缓存（INCR 版本号，旧 key 依赖 TTL 过期）
 */
export async function invalidateAdminMenuCache() {
    await Incr(CacheEnum.ADMIN_MENU_VER);
};

/**
 * 获取可作为父级容器的顶级菜单选项（开发工具/代码生成向导使用）
 * @returns 顶级启用菜单的 id / 标题 / 路径
 */
export async function GetTopMenuOptions(): Promise<Array<{
    menuId: number;
    title: string;
    path: string;
    icon: string | null;
}>> {
    const where = CreateQueryBuilder(systemMenuSchema)
        .eq('delFlag', false)
        .eq('status', true)
        .build();
    const menus = await FindAll(systemMenuSchema, where, {
        orderByColumn: 'sort',
        sortRule: 'asc',
    });
    return menus
        .filter((menu) => menu.parentId == null || menu.parentId === 0)
        .map((menu) => ({
            menuId: menu.menuId,
            title: menu.title || '',
            path: menu.path || '',
            icon: menu.icon ?? null,
        }));
};