"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthenticationService = void 0;
const google_auth_library_1 = require("google-auth-library");
const enums_1 = require("../../common/enums");
const exceptions_1 = require("../../common/exceptions");
const services_1 = require("../../common/services");
const email_1 = require("../../common/utils/email");
const otp_1 = require("../../common/utils/otp");
const security_1 = require("../../common/utils/security");
const user_repository_1 = require("../../DB/repository/user.repository");
const config_1 = require("../../config/config");
class AuthenticationService {
    userRepository;
    redis;
    tokenservice;
    notfication;
    constructor() {
        this.userRepository = new user_repository_1.UserRepository();
        this.tokenservice = new services_1.TokenService();
        this.redis = services_1.redisService;
        this.notfication = services_1.notficationService;
    }
    async verifyEmailOtp({ email, subject, title }) {
        const isBlockedTTL = await this.redis.otpBlockKey({ email, subject });
        const ttlNumber = Number(isBlockedTTL);
        if (ttlNumber > 0) {
            throw new exceptions_1.BadRequestException(`you have reached max request trail count please try again later after ${isBlockedTTL} seconds`);
        }
        const oldCodeTtl = await this.redis.ttl(this.redis.otpKey({ email, subject }));
        if (oldCodeTtl > 0) {
            throw new exceptions_1.BadRequestException(`Sorry we connot send new otp until first one expires please try again after ${oldCodeTtl}`);
        }
        const maxTrailCountKey = this.redis.otpMaxRequestKey({ email, subject });
        const checkMaxOtpRequest = Number(await this.redis.get(maxTrailCountKey) || 0);
        if (checkMaxOtpRequest >= 3) {
            await this.redis.set({
                key: this.redis.otpBlockKey({ email, subject }),
                value: 1,
                ttl: 300
            });
            throw new exceptions_1.BadRequestException(`you have reached max request trail count please try again later after 300 seconds`);
        }
        const code = (0, otp_1.generateOtp)();
        await this.redis.set({
            key: this.redis.otpKey({ email, subject }),
            value: await (0, security_1.generateHash)({ plaintext: `${code}` }),
            ttl: 120
        });
        email_1.emailEmitter.emit("sendEmail", async () => {
            await (0, email_1.sendEmail)({
                to: email,
                subject,
                html: (0, email_1.emailTemplate)({ code, title })
            });
            checkMaxOtpRequest > 0 ? await this.redis.increment(maxTrailCountKey) : await this.redis.set({ key: maxTrailCountKey, value: 1, ttl: 300 });
        });
        return;
    }
    async login({ email, FCM }, issuer) {
        const user = await this.userRepository.findOne({
            filter: {
                email,
                provider: enums_1.ProviderEnum.SYSTEM,
                confirmEmail: { $exists: true },
            },
        });
        if (!user) {
            throw new exceptions_1.NotFoundException('invalid login credentials or invalid login approach');
        }
        if (FCM) {
            await this.redis.addFCM(user._id, FCM);
            const tokens = await this.redis.getFCMs(user._id);
            if (tokens?.length) {
                await this.notfication.sendNotfications({ tokens, data: { title: "Logen", body: `Now Logen at ${new Date()}` } });
            }
        }
        return await this.tokenservice.createLoginCredentials(user, issuer);
    }
    async signup({ email, username, password, phone }) {
        const checkUserExist = await this.userRepository.findOne({
            filter: { email },
            porjection: "email",
        });
        if (checkUserExist) {
            throw new exceptions_1.ConflictException("Email exist");
        }
        const user = await this.userRepository.createOne({
            data: {
                email,
                username,
                password: await (0, security_1.generateHash)({ plaintext: password }),
                phone: phone ? await (0, security_1.generateEncrption)(phone) : undefined
            }
        });
        if (!user) {
            throw new exceptions_1.BadRequestException("Fail");
        }
        this.verifyEmailOtp({ email, subject: enums_1.EmailEnum.CONFIRM_EMAIL, title: "verify Email" });
        return user.toJSON();
    }
    async confirmEmailf({ email, otp }) {
        const hoshOtp = await this.redis.get(this.redis.otpKey({ email, subject: enums_1.EmailEnum.CONFIRM_EMAIL }));
        if (!hoshOtp) {
            throw new exceptions_1.NotFoundException("Expired Otp");
        }
        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: enums_1.ProviderEnum.SYSTEM }
        });
        if (!account) {
            throw new exceptions_1.NotFoundException('Fail to matching account');
        }
        if (!await (0, security_1.compareHash)({ plaintext: otp, cipherText: hoshOtp })) {
            throw new exceptions_1.ConflictException('Invalid otp');
        }
        account.confirmEmail = new Date();
        await account.save();
        await this.redis.deleteKey(await this.redis.keys(this.redis.otpKey({ email })));
        return;
    }
    async reSendConfirmEmail({ email }) {
        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: enums_1.ProviderEnum.SYSTEM }
        });
        if (!account) {
            throw new exceptions_1.NotFoundException('Fail to matching account');
        }
        await this.verifyEmailOtp({ email, subject: enums_1.EmailEnum.CONFIRM_EMAIL, title: "verify Email" });
        return;
    }
    async verifyGoogleAccount(idToken) {
        const client = new google_auth_library_1.OAuth2Client();
        const ticket = await client.verifyIdToken({
            idToken,
            audience: config_1.CLIENT_IDS,
        });
        const payload = ticket.getPayload();
        if (!payload?.email_verified) {
            throw new exceptions_1.BadRequestException('Fail to verify this account with google');
        }
        return payload;
    }
    async loginWithGmail(idToken, issuer) {
        const payload = await this.verifyGoogleAccount(idToken);
        const user = await this.userRepository.findOne({
            filter: { email: payload.email, provider: enums_1.ProviderEnum.GOOGLE }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException('invalid login credentials or invalid login approach');
        }
        return await this.tokenservice.createLoginCredentials(user, issuer);
    }
    async signupWithGmail(idToken, issuer) {
        const payload = await this.verifyGoogleAccount(idToken);
        const checkUserExist = await this.userRepository.findOne({ filter: { email: payload.email } });
        if (checkUserExist) {
            if (checkUserExist?.provider == enums_1.ProviderEnum.SYSTEM) {
                throw new exceptions_1.ConflictException('account already exist with different provider');
            }
            const account = await this.loginWithGmail(idToken, issuer);
            return { account, status: 200 };
        }
        const user = await this.userRepository.createOne({
            data: {
                firstName: payload.given_name,
                lastName: payload.family_name,
                email: payload.email,
                provider: enums_1.ProviderEnum.GOOGLE,
                profilePictures: payload.picture,
                confirmEmail: new Date()
            }
        });
        return { account: await this.tokenservice.createLoginCredentials(user, issuer) };
    }
    async forgotPassword({ email }) {
        const account = await this.userRepository.findOne({
            filter: {
                email,
                confirmEmail: { $exists: true },
                provider: enums_1.ProviderEnum.SYSTEM
            }
        });
        if (!account) {
            throw new exceptions_1.NotFoundException("Invalid account");
        }
        await this.verifyEmailOtp({ email, subject: enums_1.EmailEnum.FORGOT_PASSWORD, title: "Forgot_Password" });
        return;
    }
    ;
}
exports.AuthenticationService = AuthenticationService;
exports.default = new AuthenticationService();
