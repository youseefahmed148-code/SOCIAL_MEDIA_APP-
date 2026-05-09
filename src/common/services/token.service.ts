import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken'
import { ACCESS_EXPIRES_IN, REFRESH_EXPIRES_IN, System_REFRESH_TOKEN_SECRET_KEY, System_TOKEN_SECRET_KEY, User_REFRESH_TOKEN_SECRET_KEY, User_TOKEN_SECRET_KEY } from '../../config/config'
import { RoleEnum, TokenTypeEnum } from '../enums'
import { BadRequestException, NotFoundException, UNauthorizedException } from '../exceptions'
import { UserRepository } from '../../DB/repository/user.repository'
import { redisService, RedisService } from './redis.service'
import { HydratedDocument, Types } from 'mongoose'
import { IUser } from '../interfaces'
import { randomUUID } from 'node:crypto'

type SignatureType = { accessSignature: string, refreshSignature: string }
export class TokenService {
    private readonly userRepository: UserRepository;
    private readonly redis: RedisService
    constructor() {
        this.userRepository = new UserRepository()
        this.redis = redisService
    }

    sign = async ({
        payload,
        secret = System_TOKEN_SECRET_KEY,
        options
    }: {
        payload: object,
        secret?: string,
        options?: SignOptions,
    }): Promise<string> => {
        return await jwt.sign(payload, secret, options)
    }

    verify = async ({
        token,
        secret = System_TOKEN_SECRET_KEY,
        options
    }: {
        token: string,
        secret?: string,
        options?: SignOptions,
    }): Promise<JwtPayload> => {
        return await jwt.verify(token, secret) as JwtPayload
    }

    detectSignatureLevel = async (role: RoleEnum): Promise<SignatureType> => {
        let signatures: SignatureType;
        switch (role) {
            case RoleEnum.ADMIN:
                signatures = {
                    accessSignature: System_TOKEN_SECRET_KEY,
                    refreshSignature: System_REFRESH_TOKEN_SECRET_KEY
                }
                break;

            default:
                signatures = {
                    accessSignature: User_TOKEN_SECRET_KEY,
                    refreshSignature: User_REFRESH_TOKEN_SECRET_KEY
                }
                break;
        }
        return signatures
    }

    getSignature = async (tokenType = TokenTypeEnum.ACCESS, signatureLevel: RoleEnum): Promise<string> => {
        const signatures = await this.detectSignatureLevel(signatureLevel)
        let signature;
        switch (tokenType) {
            case TokenTypeEnum.REFRESH:
                signature = signatures.refreshSignature
                break;

            default:
                signature = signatures.accessSignature
                break;
        }
        return signature
    }

    decodeToken = async ({ token, tokenType = TokenTypeEnum.ACCESS }:
        { token: string, tokenType: TokenTypeEnum }): Promise<{
            user: HydratedDocument<IUser>,
            decode: JwtPayload
        }> => {
        const decode = jwt.decode(token) as JwtPayload;
        if (!decode?.aud?.length) {
            throw new BadRequestException('Fail to decoded this token aud is required')
        }

        const [decodeTokenType, audienceType] = decode.aud
        if (decodeTokenType == undefined || audienceType == undefined) {
            throw new BadRequestException("Missing token audiance")
        }
        if (tokenType != tokenType as unknown as TokenTypeEnum) {
            throw new BadRequestException(`Invalid token type token of type ${decodeTokenType} 
            cannot access this api while we expected token of type ${tokenType}`
            )
        }
        if (decode.jti && await this.redis.get(this.redis.revokeTokenKey({ userId: decode.sub as string, jti: decode.jti }))) {
            throw new UNauthorizedException("Invalid login session")

        }
        const secret = await this.getSignature(decodeTokenType as unknown as TokenTypeEnum, audienceType as unknown as RoleEnum)

        const verifiedData = await this.verify({ token, secret })

        if (!verifiedData?.sub) {
            throw new NotFoundException('Invalid token payload')
        }
        const user = await this.userRepository.findOne({
            filter: {
                _id: verifiedData.sub
            }
        })
        if (!user) {
            throw new NotFoundException('Not Register account')
        }
        if (user.changeCredentialsTime && user.changeCredentialsTime.getTime() >= ((decode.iat as number || 0) * 1000)) {
            throw new UNauthorizedException("Invalid login session")
        }
        return { user, decode }

    }

    createLoginCredentials = async (user: HydratedDocument<IUser>, issuer: string): Promise<{ access_token: string, refresh_token: string }> => {

        const { accessSignature, refreshSignature } = await this.detectSignatureLevel(user.role)
        const jwtid = randomUUID()
        const access_token = await this.sign({
            payload: { sub: user._id },
            secret: accessSignature,
            options: {
                issuer,
                audience: [TokenTypeEnum.ACCESS as unknown as string, user.role as unknown as string],
                expiresIn: ACCESS_EXPIRES_IN,
                jwtid,
            }
        })
        const refresh_token = await this.sign({
            payload: { sub: user._id },
            secret: refreshSignature,
            options: {
                issuer,
                audience: [TokenTypeEnum.REFRESH as unknown as string, user.role as unknown as string],
                expiresIn: REFRESH_EXPIRES_IN,
                jwtid,
            }
        })
        return { access_token, refresh_token }
    }

    createRevokeToken = async ({ userId, jti, ttl }: { userId:Types.ObjectId|string, jti: string, ttl: number }) => {
        await this.redis.set({
            key: this.redis.revokeTokenKey({ userId, jti }),
            value: jti,
            ttl
        })
        return;
    }

}