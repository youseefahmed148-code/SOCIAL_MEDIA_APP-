import { type NextFunction, type Request, type Response, Router } from 'express'
import { successResponse } from '../../common/response'
import { Authentication, authorization } from '../../middleware'
import userService from './user.service'
import { endpoint } from './user.authorization'
import { storageApproachEnum, TokenTypeEnum } from '../../common/enums'
import { cloudFileUpload, FileFieldValidation } from '../../common/utils/multer'
const router = Router()

router.patch("/profile-image",
    Authentication(),

    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.profileImage(req.body, req.user)
        return successResponse({ res, data })
    }

)
router.patch("/profile-cover-image",
    Authentication(),
    cloudFileUpload({
        validation: FileFieldValidation.image,
        storageApproach: storageApproachEnum.DISK
    }).array("attachments", 2),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.profileCoverImages(req.files as Express.Multer.File[], req.user)
        return successResponse({ res, data })
    }

)
router.post("/",
    Authentication(),
    authorization(endpoint.profile),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.profile(req.user)
        return successResponse({ res, data })
    })
router.delete("/soft-delete",
    Authentication(),
    authorization(endpoint.softDelete),
    async (req: Request, res: Response, next: NextFunction) => {
        await userService.softDelete(req.user);
        return successResponse({ res, data: "Account deactivated successfully" });
    }
);
router.delete("/hard-delete/:userId",
    Authentication(),
    authorization(endpoint.hardDelete),
    async (req: Request, res: Response, next: NextFunction) => {
        await userService.hardDelete(req.user._id);
        return successResponse({ res, data: "Account permanently deleted" });
    }
);
router.post("/logout", Authentication(), async (req, res, next) => {
    const status = await userService.logout(req.body, req.user, req.decode as { jti: string, iat: number, sub: string })
    return successResponse({ res, status });
})
router.post("/rotate", Authentication(TokenTypeEnum.REFRESH), async (req, res, next) => {
    const credentials = await userService.rotate(req.user, req.decode as { jti: string, iat: number, sub: string }, `${req.protocol}://${req.host}`)
    return successResponse({ res, status: 201, data: { ...credentials } });
})
router.delete("/",
    Authentication(),

    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.deleteProfile(req.user)
        return successResponse({ res, data })
    }

)
export default router