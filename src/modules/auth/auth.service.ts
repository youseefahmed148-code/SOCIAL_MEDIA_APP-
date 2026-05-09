import { OAuth2Client, TokenPayload } from "google-auth-library";
import { EmailEnum, ProviderEnum } from "../../common/enums";
import { BadRequestException, ConflictException, NotFoundException } from "../../common/exceptions";
import { IUser } from "../../common/interfaces";
import { notficationService, NotficationService, redisService, RedisService, TokenService } from "../../common/services";
import { emailEmitter, emailTemplate, sendEmail } from "../../common/utils/email";
import { generateOtp } from "../../common/utils/otp";
import { compareHash, generateEncrption, generateHash } from "../../common/utils/security";
import { UserRepository } from "../../DB/repository/user.repository";
import { confirmEmailDto, LoginDto, reSendConfirmEmailDto, SignupDto } from "./auth.dto";
import { ILoginResponse } from "./auth.entity";
import { CLIENT_IDS } from "../../config/config";

export class AuthenticationService {
    private readonly userRepository: UserRepository;
    private readonly redis: RedisService;
    private readonly tokenservice: TokenService;
    private readonly notfication: NotficationService;

    constructor() {
        this.userRepository = new UserRepository()
        this.tokenservice = new TokenService()
        this.redis = redisService
        this.notfication = notficationService
    }

    private async verifyEmailOtp({
        email,
        subject,
        title

    }: {
        email: string,
        subject: EmailEnum,
        title: string
    }) {
        // check block condition

        const isBlockedTTL = await this.redis.otpBlockKey({ email, subject })
        const ttlNumber = Number(isBlockedTTL);
        if (ttlNumber > 0) {
            throw new BadRequestException(`you have reached max request trail count please try again later after ${isBlockedTTL} seconds`)
        }

        const oldCodeTtl = await this.redis.ttl(this.redis.otpKey({ email, subject }))
        if (oldCodeTtl > 0) {
            throw new BadRequestException(`Sorry we connot send new otp until first one expires please try again after ${oldCodeTtl}`)
        }
        //check max request trail 
        const maxTrailCountKey = this.redis.otpMaxRequestKey({ email, subject });
        const checkMaxOtpRequest = Number(await this.redis.get(maxTrailCountKey) || 0)
        if (checkMaxOtpRequest >= 3) {
            await this.redis.set({
                key: this.redis.otpBlockKey({ email, subject }),
                value: 1,
                ttl: 300
            })
            throw new BadRequestException(`you have reached max request trail count please try again later after 300 seconds`)
        }
        const code = generateOtp();
        await this.redis.set({
            key: this.redis.otpKey({ email, subject }),
            value: await generateHash({ plaintext: `${code}` }),
            ttl: 120
        })

        emailEmitter.emit("sendEmail", async () => {
            await sendEmail({
                to: email,
                subject,
                html: emailTemplate({ code, title })
            })

            checkMaxOtpRequest > 0 ? await this.redis.increment(maxTrailCountKey) : await this.redis.set({ key: maxTrailCountKey, value: 1, ttl: 300 })
        })



        return;
    }

    public async login({email,FCM}: LoginDto, issuer: string): Promise<ILoginResponse> {
        const user = await this.userRepository.findOne(
            {
                filter: {
                    email,
                    provider: ProviderEnum.SYSTEM,
                    confirmEmail: { $exists: true },
                },
            }
        );
        if (!user) {
            throw new NotFoundException('invalid login credentials or invalid login approach')
        }
        if (FCM) {
            
            await this.redis.addFCM(user._id,FCM)
            const tokens =await this.redis.getFCMs(user._id)
            if (tokens?.length) {
                await this.notfication.sendNotfications({tokens,data:{title:"Logen",body:`Now Logen at ${new Date()}`}})
            }
        }
        return await this.tokenservice.createLoginCredentials(user, issuer)
    }

    public async signup({ email, username, password, phone }: SignupDto): Promise<IUser> {

        const checkUserExist = await this.userRepository.findOne({
            filter: { email },
            porjection: "email",
            // options: { lean: true }
        })
        if (checkUserExist) {
            throw new ConflictException("Email exist")
        }

        const user = await this.userRepository.createOne({
            data: {
                email,
                username,
                password: await generateHash({ plaintext: password }),
                phone: phone ? await generateEncrption(phone) : undefined
            }
        })
        if (!user) {
            throw new BadRequestException("Fail")
        }

        this.verifyEmailOtp({ email, subject: EmailEnum.CONFIRM_EMAIL, title: "verify Email" })
        return user.toJSON()
    }

    public async confirmEmailf({ email, otp }: confirmEmailDto) {

        const hoshOtp = await this.redis.get(this.redis.otpKey({ email, subject: EmailEnum.CONFIRM_EMAIL }))
        if (!hoshOtp) {
            throw new NotFoundException("Expired Otp")
        }
        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: ProviderEnum.SYSTEM }
        });
        if (!account) {
            throw new NotFoundException('Fail to matching account')
        }
        if (!await compareHash({ plaintext: otp, cipherText: hoshOtp })) {
            throw new ConflictException('Invalid otp')
        }
        account.confirmEmail = new Date()
        await account.save()
        await this.redis.deleteKey(await this.redis.keys(this.redis.otpKey({ email })))
        return;
    }

    public async reSendConfirmEmail({ email }: reSendConfirmEmailDto) {
        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: ProviderEnum.SYSTEM }
        });
        if (!account) {
            throw new NotFoundException('Fail to matching account')
        }


        await this.verifyEmailOtp({ email, subject: EmailEnum.CONFIRM_EMAIL, title: "verify Email" });

        return;
    }

    private async verifyGoogleAccount(idToken: string): Promise<TokenPayload> {
        const client = new OAuth2Client();
        const ticket = await client.verifyIdToken({
            idToken,
            audience: CLIENT_IDS,
        });
        const payload = ticket.getPayload();
        if (!payload?.email_verified) {
            throw new BadRequestException('Fail to verify this account with google')
        }
        return payload;
    }

    async loginWithGmail(idToken: string, issuer: string) {

        const payload = await this.verifyGoogleAccount(idToken);
        const user = await this.userRepository.findOne({
            filter: { email: payload.email as string, provider: ProviderEnum.GOOGLE }
        });
        if (!user) {
            throw new NotFoundException('invalid login credentials or invalid login approach')

        }

        return await this.tokenservice.createLoginCredentials(user, issuer)
    }

    async signupWithGmail(idToken: string, issuer: string) {

        const payload = await this.verifyGoogleAccount(idToken);
        const checkUserExist = await this.userRepository.findOne({ filter: { email: payload.email as string } });
        if (checkUserExist) {
            if (checkUserExist?.provider == ProviderEnum.SYSTEM) {
                throw new ConflictException('account already exist with different provider')
            }
            const account = await this.loginWithGmail(idToken, issuer)
            return { account, status: 200 }
        }
        const user = await this.userRepository.createOne(
            {
                data: {
                    firstName: payload.given_name as string,
                    lastName: payload.family_name as string,
                    email: payload.email as string,
                    provider: ProviderEnum.GOOGLE,
                    profilePictures: payload.picture as string,
                    confirmEmail: new Date()
                }
            })
        return { account: await this.tokenservice.createLoginCredentials(user, issuer) }
    }

    async forgotPassword({ email }: { email: string }) {
        const account = await this.userRepository.findOne({
            filter: {
                email,
                confirmEmail: { $exists: true },
                provider: ProviderEnum.SYSTEM
            }
        });
        if (!account) {
            throw new NotFoundException("Invalid account");
        }
        await this.verifyEmailOtp({ email, subject: EmailEnum.FORGOT_PASSWORD, title: "Forgot_Password" });
        return;
    };
}
export default new AuthenticationService()