import type { AppContext } from '@/types/app-context';
import { BaseResultData } from '@/core/result';
import { GenerateToken, VerifyToken } from '@/shared/jwt';
import { BcryptCompare } from '@/shared/bcrypt';
import { GetUserBy, RegisterUser, SetUserPassword, InvalidateUserSession, ClearUserRefreshTokens } from '@/modules/system-user/handle';
import { GenerateUUID } from '@/shared/uuid';
import { GetNowTime, ConvertTimeToSecond } from '@/shared/time';
import { CacheEnum } from '@/constants/enum';
import { Get, Set, Del, SAdd, SRem, Expire } from '@/core/database/redis';
import { SendMail } from '@/infrastructure/clients/smtp';
import { GenerateForgetPasswordHtmlTemplate } from '@/shared/htmltemplate';
import config from '@/config';
import { GetUserRoleAndPermission } from '@/modules/system-role/handle';
import { InsertIpBlack } from '@/modules/system-ip-black/handle';
import { GetClientInfo, GetClientIp } from '@/shared/ip';
import { SetOnlineUserL1 } from '@/shared/online-user-l1';
import type { IAccountType } from '@/types/common';

function isPublicRegisterAllowed(): boolean {
    const v = process.env.ALLOW_PUBLIC_REGISTER;
    if (v === 'true') return true;
    if (v === 'false') return false;
    return config.app.allowPublicRegister ?? false;
};

/**
 * 账号密码登录
 * 1. 校验用户状态与密码
 * 2. 生成新的 sessionId，清除该用户全部旧 refresh token（旧会话被挤下线）
 * 3. 签发 access / refresh token，并写入在线用户与权限缓存
 * @param ctx 请求上下文，body 含 username / password
 * @returns 令牌信息，或登录失败结果
 */
export async function accountPasswordLogin(ctx: AppContext) {
    const { username, password } = ctx.body as any;
    const user = await GetUserBy('username', username);
    if (!user) return BaseResultData.fail(400, '用户名或密码错误');
    if (!user?.status) return BaseResultData.fail(403, '用户已停用');
    if (user?.delFlag) return BaseResultData.fail(410, '用户已删除');
    if (!(await BcryptCompare(password, user?.password || ''))) {
        await addPasswordErrorTimes(ctx);
        return BaseResultData.fail(400, '用户名或密码错误');
    };
    const sessionId = GenerateUUID();
    const payload = { userId: user.userId, sessionId };
    const cleared = await ClearUserRefreshTokens(user.userId);
    if (!cleared) return BaseResultData.fail(500, '刷新令牌删除失败');
    const tokens = await generateAndStoreTokens(payload);
    if ('error' in tokens) return tokens.error;
    const { roles, permissions } = await GetUserRoleAndPermission(user.userId);
    const clientInfo = await GetClientInfo(ctx);
    ctx.clientInfo = clientInfo;
    const userInfo = {
        userId: user.userId, // 用户 ID [必须]
        sessionId, // 会话标识 [必须]（仅服务端校验，不对外返回）
        username: user.username,
        nickname: user.nickname,
        email: user.email,
        phone: user.phone,
        sex: user.sex,
        avatar: user.avatar,
        loginLocation: clientInfo.loginLocation, // 登录地点 [必须]
        ipaddr: clientInfo.ipaddr, // 客户端 IP 地址 [必须]
        roles, // 角色列表 [必须]
        userType: 'admin' as IAccountType, // 用户类型 [必须]
        loginTime: GetNowTime(), // 登录时间 [必须]
    };
    const onlineKey = CacheEnum.ONLINE_USER + user.userId;
    const sessionTtl = ConvertTimeToSecond(config.jwt.refreshToken.expiresIn);
    const isSetOnline = await Set(onlineKey, userInfo, sessionTtl);
    if (!isSetOnline) return BaseResultData.fail(500, '在线用户设置失败');
    const isIndexed = await SAdd(CacheEnum.ONLINE_USER_INDEX, user.userId);
    if (!isIndexed) {
        await Del(onlineKey);
        return BaseResultData.fail(500, '在线用户设置失败');
    };
    const isSetPerm = await Set(CacheEnum.USER_PERM + user.userId, permissions, sessionTtl);
    if (!isSetPerm) return BaseResultData.fail(500, '用户权限缓存设置失败');
    const sessionUser = { ...userInfo, permissions };
    SetOnlineUserL1(user.userId, sessionUser);
    ctx.user = sessionUser;
    return BaseResultData.ok(tokens);
};

/**
 * 刷新令牌
 * 1. 校验 refresh token 与 Redis 记录（含轮换墓碑检测）
 * 2. 校验 sessionId 仍是该用户当前会话，否则视为被挤下线
 * 3. 轮换 refresh token 并续期在线会话 / 权限缓存
 * @param ctx 请求上下文，body 含 refreshToken
 * @returns 新令牌信息，或失败结果
 */
export async function refreshToken(ctx: AppContext) {
    const { refreshToken } = ctx.body as any;
    if (!refreshToken) return BaseResultData.fail(404, '刷新令牌不存在');
    const payload = await VerifyToken('refreshToken', refreshToken);
    if (!payload) return BaseResultData.fail(400, '刷新令牌无效');
    const oldKey = CacheEnum.REFRESH_TOKEN + `${payload.userId}:${payload.uuid}`;
    const oldPayload = await Get(oldKey);
    if (!oldPayload) {
        const usedKey = CacheEnum.REFRESH_USED + `${payload.userId}:${payload.uuid}`;
        if (await Get(usedKey)) {
            await InvalidateUserSession(payload.userId);
            return BaseResultData.fail(401, '会话已失效，请重新登录');
        };
        return BaseResultData.fail(400, '刷新令牌无效');
    };
    const online = await Get(CacheEnum.ONLINE_USER + payload.userId);
    if (!online?.sessionId || online.sessionId !== oldPayload.sessionId) {
        await Del(oldKey);
        await SRem(CacheEnum.REFRESH_TOKEN_INDEX + payload.userId, oldKey);
        return BaseResultData.fail(401, '账号已在其他地方登录');
    };
    const isDel = await Del(oldKey);
    if (!isDel) return BaseResultData.fail(500, '刷新令牌删除失败');
    await SRem(CacheEnum.REFRESH_TOKEN_INDEX + payload.userId, oldKey);
    const refreshExpiresIn = ConvertTimeToSecond(config.jwt.refreshToken.expiresIn);
    const usedKey = CacheEnum.REFRESH_USED + `${payload.userId}:${payload.uuid}`;
    await Set(usedKey, 1, refreshExpiresIn);
    const tokens = await generateAndStoreTokens({ userId: oldPayload.userId, sessionId: oldPayload.sessionId });
    if ('error' in tokens) return tokens.error;
    await Expire(CacheEnum.ONLINE_USER + payload.userId, refreshExpiresIn);
    await Expire(CacheEnum.USER_PERM + payload.userId, refreshExpiresIn);
    return BaseResultData.ok(tokens);
};

/**
 * 公开注册用户
 * @param ctx 请求上下文，body 含 username / password
 * @returns 注册结果
 */
export async function registerUser(ctx: AppContext) {
    if (!isPublicRegisterAllowed()) return BaseResultData.fail(403, '公开注册已关闭');
    const { username, password } = ctx.body as any;
    await RegisterUser(username, password);
    return BaseResultData.ok();
};

/**
 * 发送忘记密码重置邮件
 * @param ctx 请求上下文，body 含 email
 * @returns 统一提示结果（不暴露邮箱是否存在）
 */
export async function forgetPassword(ctx: AppContext) {
    const { email } = ctx.body as any;
    const user = await GetUserBy('email', email);
    if (user?.email && user?.status && !user?.delFlag) {
        const cacheKey = CacheEnum.FORGET_PASSWORD + user.userId;
        const uuid = GenerateUUID();
        const isSet = await Set(cacheKey, { userId: user.userId, token: uuid }, config.app.forgetPasswordExpiresIn);
        if (!isSet) return BaseResultData.fail(500);
        try {
            const resetUrl = `${config.app.forgetPasswordUrl}?token=${uuid}&uid=${user.userId}`;
            const html = GenerateForgetPasswordHtmlTemplate(resetUrl, user?.nickname || '');
            const isSend = await SendMail({
                to: email,
                subject: `[${config.app.id}] - 重置密码`,
                html,
            });
            if (!isSend) {
                await Del(cacheKey);
                return BaseResultData.fail(500);
            }
        } catch (mailError) {
            await Del(cacheKey);
            return BaseResultData.fail(500, mailError);
        }
    };
    return BaseResultData.ok(null, '如果该邮箱存在，我们已发送重置邮件');
};

/**
 * 通过邮件令牌重置密码
 * @param ctx 请求上下文，body 含 uid / token / password
 * @returns 重置结果
 */
export async function resetPassword(ctx: AppContext) {
    const { uid, token, password } = ctx.body as any;
    const key = CacheEnum.FORGET_PASSWORD + uid;
    const payload = await Get(key);
    if (!payload || payload.token !== token) return BaseResultData.fail(400, '重置令牌无效');
    await SetUserPassword(uid, password);
    const isDel = await Del(key);
    if (!isDel) return BaseResultData.fail(500, '重置令牌删除失败');
    return BaseResultData.ok(null, '密码重置成功');
};

/**
 * 退出登录，使当前用户会话立即失效
 * @param ctx 请求上下文，需已通过鉴权
 * @returns 退出结果
 */
export async function logout(ctx: AppContext) {
    const userId = ctx?.user?.userId;
    if (!userId) return BaseResultData.ok();
    await InvalidateUserSession(userId);
    return BaseResultData.ok();
};

/**
 * 生成并存储令牌；refresh key 写入后登记到用户 SET 索引
 * @param payload 含 userId / sessionId 的载荷，sessionId 绑定当前登录会话
 * @returns tokens 或 error
 */
async function generateAndStoreTokens(payload: any): Promise<{ accessToken: string, refreshToken: string, accessExpiresIn: number, refreshExpiresIn: number } | { error: any }> {
    const uuid = GenerateUUID();
    const accessToken = await GenerateToken('accessToken', payload);
    const refreshToken = await GenerateToken('refreshToken', { uuid, ...payload });
    const refreshKey = CacheEnum.REFRESH_TOKEN + `${payload.userId}:${uuid}`;
    const accessExpiresIn = ConvertTimeToSecond(config.jwt.accessToken.expiresIn);
    const refreshExpiresIn = ConvertTimeToSecond(config.jwt.refreshToken.expiresIn);
    const isSet = await Set(refreshKey, payload, refreshExpiresIn);
    if (!isSet) return { error: BaseResultData.fail(500, '刷新令牌设置失败') };
    const indexed = await SAdd(CacheEnum.REFRESH_TOKEN_INDEX + payload.userId, refreshKey, refreshExpiresIn);
    if (!indexed) {
        await Del(refreshKey);
        return { error: BaseResultData.fail(500, '刷新令牌设置失败') };
    }
    return { accessToken, refreshToken, accessExpiresIn, refreshExpiresIn };
};

// 添加密码错误次数
async function addPasswordErrorTimes(ctx: AppContext) {
    const ip = GetClientIp(ctx);
    let strCount = await Get(CacheEnum.ADMIN_LOGIN_ERROR_COUNT + ip);
    let count = Number(strCount) || 0;
    count++;
    if (count >= config.app.maxLoginAttempts) {
        await InsertIpBlack({
            ipAddress: ip,
            remark: '登录失败次数超过' + config.app.maxLoginAttempts + '次'
        });
        await Del(CacheEnum.ADMIN_LOGIN_ERROR_COUNT + ip);
        return;
    };
    await Set(CacheEnum.ADMIN_LOGIN_ERROR_COUNT + ip, count, config.app.baseCacheTime);
};
