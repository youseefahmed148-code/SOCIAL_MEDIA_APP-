import { HydratedDocument, Types } from "mongoose";
import { IUser } from "../../common/interfaces";
import { ACCESS_EXPIRES_IN, REFRESH_EXPIRES_IN } from "../../config/config";
import { redisService, RedisService, s3Service, S3Service, TokenService } from "../../common/services";
import { logoutEnum, storageApproachEnum } from "../../common/enums";
import { ConflictException, NotFoundException } from "../../common/exceptions";
import { UserRepository } from "../../DB/repository";


class UserService {
    private readonly redis: RedisService;
    private readonly tokenService: TokenService;
    private readonly userRepository: UserRepository;
    private readonly s3: S3Service

    constructor() {
        this.redis = redisService
        this.s3 = s3Service
        this.tokenService = new TokenService()
        this.userRepository = new UserRepository()

    }
    async profileCoverImages(files: Express.Multer.File[], user: HydratedDocument<IUser>) {
        const oldurls = user.profileCoverPictures
        const urls = await this.s3.uploadAssets({
            files,
            path: `Users/${user._id.toString()}/profile/cover`,
            storageApproach: storageApproachEnum.DISK
        })
        user.profileCoverPictures = urls
        await user.save()
        if (oldurls?.length) {
            await this.s3.deleteAssets({
                Keys: oldurls.map(ele => { return { Key: ele } })
            })
        }
        return user.toJSON()
    }
    async profileImage({ ContentType, Originalname }: { ContentType: string, Originalname: string }, user: HydratedDocument<IUser>): Promise<{ user: IUser, url: string }> {

        // const oldPic = user.profilePictures
        const { url } = await this.s3.createPreSignedUploadLink({
            path: `Users/${user._id.toString()}/profile`,
            Originalname,
            ContentType
        })
        // user.profilePictures = key as string
        // await user.save()
        // if (oldPic) {
        //     await this.s3.deleteAsset({ Key: oldPic })
        // }
        return { user, url }
    }
    async profile(user: HydratedDocument<IUser>): Promise<any> {
        return user.toJSON()
    }
    async softDelete(user: HydratedDocument<IUser>): Promise<void> {
        if (user.deletedAt) {
            throw new ConflictException("Account is already deactivated");
        }
        user.deletedAt = new Date();
        await user.save();

        await this.redis.deleteKey(
            await this.redis.keys(this.redis.baseRevokeTokenKey(user._id.toString()))
        );
    }
    async hardDelete(userId: Types.ObjectId): Promise<void> {
        const user = await this.userRepository.findOne({
            filter: { _id: userId, paranoid: false }
        });

        if (!user) {
            throw new NotFoundException("User not found");
        }
        if (!user.deletedAt) {
            throw new ConflictException("Soft delete the account first before hard delete");
        }

        await this.userRepository.findByIdAndDelete({ _Id: userId });

        await this.redis.deleteKey(
            await this.redis.keys(this.redis.baseRevokeTokenKey(userId.toString()))
        );
    }
    async logout({ flag }: { flag: logoutEnum }, user: HydratedDocument<IUser>, { jti, iat, sub }: { jti: string, iat: number, sub: string }): Promise<number> {
        let status = 200;
        switch (flag) {
            case logoutEnum.ALL:
                user.changeCredentialsTime = new Date()
                await user.save();
                await this.redis.deleteKey(await this.redis.keys(this.redis.baseRevokeTokenKey(sub)))
                break;

            default:
                await this.tokenService.createRevokeToken({
                    userId: sub,
                    jti,
                    ttl: iat + REFRESH_EXPIRES_IN
                })
                status = 201
                break;
        }

        return status
    }
    async rotate(user: HydratedDocument<IUser>, { sub, jti, iat }: { jti: string, iat: number, sub: string }, issuer: string) {
        if ((iat + ACCESS_EXPIRES_IN) * 1000 >= Date.now() + (30000)) {
            throw new ConflictException('Current access token still valid')
        }
        await this.tokenService.createRevokeToken({
            userId: sub,
            jti,
            ttl: iat + REFRESH_EXPIRES_IN
        })
        return await this.tokenService.createLoginCredentials(user, issuer)
    }
    async deleteProfile(user: HydratedDocument<IUser>) {
        const account = await this.userRepository.deleteOne({ filter: { _id: user._id, force: true } })
        if (!account.deletedCount) {
            throw new NotFoundException("Invalid account")
        }
        await this.s3.deleteFolderByPrefix({ prefix: `Users/${user._id.toString()}` })
        return account
    }
}
export default new UserService()