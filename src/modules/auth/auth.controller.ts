import { type NextFunction, type Request, type Response, Router } from 'express'
import authService from './auth.service'
import { successResponse } from '../../common/response'
import * as validators from './auth.validation'
import { validation } from '../../middleware'
import { ILoginResponse } from './auth.entity'
const router = Router()

router.post("/login",
    validation(validators.login),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {

        const data = await authService.login(req.body, `${req.protocol}://${req.host}`)
        return successResponse<ILoginResponse>({ res, data })
    })
router.post("/signup",
    validation(validators.signup),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {

        const data = await authService.signup(req.body)
        return successResponse<any>({ res, status: 201, data })
    })
router.patch(
    "/confirm-email",
    validation(validators.confirmEmail),
    async (req: Request, res: Response, next: NextFunction) => {
        await authService.confirmEmailf(req.body)
        return successResponse({ res })
    })
router.patch(
    "/reSend-confirm-email",
    validation(validators.reSendConfirmEmail),
    async (req: Request, res: Response, next: NextFunction) => {
        await authService.reSendConfirmEmail(req.body)
        return successResponse({ res })
    })
router.post("/signup/gmail", async (req, res, next) => {
    const { account, status = 201 } = await authService.signupWithGmail(req.body, `${req.protocol}://${req.host}`)
    return successResponse({ res, status, data: { account } })
})
router.post("/login/gmail", async (req, res, next) => {
    const account = await authService.loginWithGmail(req.body, `${req.protocol}://${req.host}`)
    return successResponse({ res, data: { account } })
})
router.post("/forgot-password", validation(validators.forget_Password), async (req, res, next) => {
    await authService.forgotPassword(req.body);
    return successResponse({ res, message: "OTP sent to your email" });
});
export default router