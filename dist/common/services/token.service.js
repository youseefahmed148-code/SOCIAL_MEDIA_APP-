"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TokenService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = require("../../config/config");
const enums_1 = require("../enums");
const exceptions_1 = require("../exceptions");
const user_repository_1 = require("../../DB/repository/user.repository");
const redis_service_1 = require("./redis.service");
const node_crypto_1 = require("node:crypto");
class TokenService {
    userRepository;
    redis;
    constructor() {
        this.userRepository = new user_repository_1.UserRepository();
        this.redis = redis_service_1.redisService;
    }
    sign = async ({ payload, secret = config_1.System_TOKEN_SECRET_KEY, options }) => {
        return await jsonwebtoken_1.default.sign(payload, secret, options);
    };
    verify = async ({ token, secret = config_1.System_TOKEN_SECRET_KEY, options }) => {
        return await jsonwebtoken_1.default.verify(token, secret);
    };
    detectSignatureLevel = async (role) => {
        let signatures;
        switch (role) {
            case enums_1.RoleEnum.ADMIN:
                signatures = {
                    accessSignature: config_1.System_TOKEN_SECRET_KEY,
                    refreshSignature: config_1.System_REFRESH_TOKEN_SECRET_KEY
                };
                break;
            default:
                signatures = {
                    accessSignature: config_1.User_TOKEN_SECRET_KEY,
                    refreshSignature: config_1.User_REFRESH_TOKEN_SECRET_KEY
                };
                break;
        }
        return signatures;
    };
    getSignature = async (tokenType = enums_1.TokenTypeEnum.ACCESS, signatureLevel) => {
        const signatures = await this.detectSignatureLevel(signatureLevel);
        let signature;
        switch (tokenType) {
            case enums_1.TokenTypeEnum.REFRESH:
                signature = signatures.refreshSignature;
                break;
            default:
                signature = signatures.accessSignature;
                break;
        }
        return signature;
    };
    decodeToken = async ({ token, tokenType = enums_1.TokenTypeEnum.ACCESS }) => {
        const decode = jsonwebtoken_1.default.decode(token);
        if (!decode?.aud?.length) {
            throw new exceptions_1.BadRequestException('Fail to decoded this token aud is required');
        }
        const [decodeTokenType, audienceType] = decode.aud;
        if (decodeTokenType == undefined || audienceType == undefined) {
            throw new exceptions_1.BadRequestException("Missing token audiance");
        }
        if (tokenType != tokenType) {
            throw new exceptions_1.BadRequestException(`Invalid token type token of type ${decodeTokenType} 
            cannot access this api while we expected token of type ${tokenType}`);
        }
        if (decode.jti && await this.redis.get(this.redis.revokeTokenKey({ userId: decode.sub, jti: decode.jti }))) {
            throw new exceptions_1.UNauthorizedException("Invalid login session");
        }
        const secret = await this.getSignature(decodeTokenType, audienceType);
        const verifiedData = await this.verify({ token, secret });
        if (!verifiedData?.sub) {
            throw new exceptions_1.NotFoundException('Invalid token payload');
        }
        const user = await this.userRepository.findOne({
            filter: {
                _id: verifiedData.sub
            }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException('Not Register account');
        }
        if (user.changeCredentialsTime && user.changeCredentialsTime.getTime() >= ((decode.iat || 0) * 1000)) {
            throw new exceptions_1.UNauthorizedException("Invalid login session");
        }
        return { user, decode };
    };
    createLoginCredentials = async (user, issuer) => {
        const { accessSignature, refreshSignature } = await this.detectSignatureLevel(user.role);
        const jwtid = (0, node_crypto_1.randomUUID)();
        const access_token = await this.sign({
            payload: { sub: user._id },
            secret: accessSignature,
            options: {
                issuer,
                audience: [enums_1.TokenTypeEnum.ACCESS, user.role],
                expiresIn: config_1.ACCESS_EXPIRES_IN,
                jwtid,
            }
        });
        const refresh_token = await this.sign({
            payload: { sub: user._id },
            secret: refreshSignature,
            options: {
                issuer,
                audience: [enums_1.TokenTypeEnum.REFRESH, user.role],
                expiresIn: config_1.REFRESH_EXPIRES_IN,
                jwtid,
            }
        });
        return { access_token, refresh_token };
    };
    createRevokeToken = async ({ userId, jti, ttl }) => {
        await this.redis.set({
            key: this.redis.revokeTokenKey({ userId, jti }),
            value: jti,
            ttl
        });
        return;
    };
}
exports.TokenService = TokenService;
