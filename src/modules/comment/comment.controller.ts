import { type NextFunction, type Request, type Response, Router } from "express";
import { Authentication, validation } from "../../middleware";
import { cloudFileUpload, FileFieldValidation } from "../../common/utils/multer";
import { successResponse } from "../../common/response";
import * as validators from './comment.validation'
import { commentService } from "./comment.service";
import { CreateCommentParamsDto, CreateReplyOnCommentParamsDto } from "./comment.dto";
import { IComment } from "../../common/interfaces";

const router = Router({ mergeParams: true });


router.post(
    "/",
    Authentication(),
    cloudFileUpload({ validation: FileFieldValidation.image }).array("attachments", 2),
    validation(validators.createComment),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await commentService.createComment(req.params as CreateCommentParamsDto, { ...req.body, files: req.files }, req.user)
        return successResponse<IComment>({ res, status: 201, data })
    }
)

router.post(
    "/:commentId/reply",
    Authentication(),
    cloudFileUpload({ validation: FileFieldValidation.image }).array("attachments", 2),
    validation(validators.replyOnComment),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await commentService.replyOnComment(req.params as CreateReplyOnCommentParamsDto, { ...req.body, files: req.files }, req.user)
        return successResponse<IComment>({ res, status: 201, data })
    }
)

export default router