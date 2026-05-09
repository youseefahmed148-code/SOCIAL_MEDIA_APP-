"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../../config/config");
const services_1 = require("../../common/services");
const enums_1 = require("../../common/enums");
const exceptions_1 = require("../../common/exceptions");
const repository_1 = require("../../DB/repository");
class UserService {
    redis;
    tokenService;
    userRepository;
    s3;
    constructor() {
        this.redis = services_1.redisService;
        this.s3 = services_1.s3Service;
        this.tokenService = new services_1.TokenService();
        this.userRepository = new repository_1.UserRepository();
    }
    async profileCoverImages(files, user) {
        const oldurls = user.profileCoverPictures;
        const urls = await this.s3.uploadAssets({
            files,
            path: `Users/${user._id.toString()}/profile/cover`,
            storageApproach: enums_1.storageApproachEnum.DISK
        });
        user.profileCoverPictures = urls;
        await user.save();
        if (oldurls?.length) {
            await this.s3.deleteAssets({
                Keys: oldurls.map(ele => { return { Key: ele }; })
            });
        }
        return user.toJSON();
    }
    async profileImage({ ContentType, Originalname }, user) {
        const { url } = await this.s3.createPreSignedUploadLink({
            path: `Users/${user._id.toString()}/profile`,
            Originalname,
            ContentType
        });
        return { user, url };
    }
    async profile(user) {
        return user.toJSON();
    }
    async softDelete(user) {
        if (user.deletedAt) {
            throw new exceptions_1.ConflictException("Account is already deactivated");
        }
        user.deletedAt = new Date();
        await user.save();
        await this.redis.deleteKey(await this.redis.keys(this.redis.baseRevokeTokenKey(user._id.toString())));
    }
    async hardDelete(userId) {
        const user = await this.userRepository.findOne({
            filter: { _id: userId, paranoid: false }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException("User not found");
        }
        if (!user.deletedAt) {
            throw new exceptions_1.ConflictException("Soft delete the account first before hard delete");
        }
        await this.userRepository.findByIdAndDelete({ _Id: userId });
        await this.redis.deleteKey(await this.redis.keys(this.redis.baseRevokeTokenKey(userId.toString())));
    }
    async logout({ flag }, user, { jti, iat, sub }) {
        let status = 200;
        switch (flag) {
            case enums_1.logoutEnum.ALL:
                user.changeCredentialsTime = new Date();
                await user.save();
                await this.redis.deleteKey(await this.redis.keys(this.redis.baseRevokeTokenKey(sub)));
                break;
            default:
                await this.tokenService.createRevokeToken({
                    userId: sub,
                    jti,
                    ttl: iat + config_1.REFRESH_EXPIRES_IN
                });
                status = 201;
                break;
        }
        return status;
    }
    async rotate(user, { sub, jti, iat }, issuer) {
        if ((iat + config_1.ACCESS_EXPIRES_IN) * 1000 >= Date.now() + (30000)) {
            throw new exceptions_1.ConflictException('Current access token still valid');
        }
        await this.tokenService.createRevokeToken({
            userId: sub,
            jti,
            ttl: iat + config_1.REFRESH_EXPIRES_IN
        });
        return await this.tokenService.createLoginCredentials(user, issuer);
    }
    async deleteProfile(user) {
        const account = await this.userRepository.deleteOne({ filter: { _id: user._id, force: true } });
        if (!account.deletedCount) {
            throw new exceptions_1.NotFoundException("Invalid account");
        }
        await this.s3.deleteFolderByPrefix({ prefix: `Users/${user._id.toString()}` });
        return account;
    }
}
exports.default = new UserService();
