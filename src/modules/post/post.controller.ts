import { type NextFunction, type Request, type Response, Router } from "express";
import { Authentication, validation } from "../../middleware";
import { cloudFileUpload, FileFieldValidation } from "../../common/utils/multer";
import { successResponse } from "../../common/response";
import * as validators from './post.validation'
import { postService } from "./post.service";
import { paginateDto } from "../../common/validation";
import { ReactPostParamsDto, ReactPostQueryDto, UpdatePostBodyDto, UpdatePostParamsDto } from "./post.dto";
import { CommentRouter } from "../comment";

const router = Router();
router.use('/:postId/comment', CommentRouter)

router.get(
    "/",
    Authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.postList(req.query as paginateDto, req.user)
        return successResponse({ res, status: 200, data })
    }
)
router.post(
    "/",
    Authentication(),
    cloudFileUpload({ validation: FileFieldValidation.image }).array("attachments", 2),
    validation(validators.createPost),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.createPost({ ...req.body, files: req.files }, req.user)
        return successResponse({ res, status: 201, data })
    }
)
router.patch(
    "/:postId",
    Authentication(),
    cloudFileUpload({ validation: FileFieldValidation.image }).array("attachments", 2),
    validation(validators.updatePost),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.updatePost(req.params as UpdatePostParamsDto, req.body as UpdatePostBodyDto, req.user)
        return successResponse({ res, status: 200, data })
    }
)
router.patch(
    "/:postId/react",
    Authentication(),
    validation(validators.reactPost),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.reactPost(req.params as ReactPostParamsDto, req.query as unknown as ReactPostQueryDto, req.user)
        return successResponse({ res, status: 200, data })
    }
)

export default router