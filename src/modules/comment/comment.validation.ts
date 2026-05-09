import { z } from 'zod'
import { generalValidationFields } from '../../common/validation'
import { FileFieldValidation } from '../../common/utils/multer'

export const createComment = {
    params: z.strictObject({
        postId: generalValidationFields.id
    }),
    body: z.strictObject({
        content: z.string().optional(),
        files: z.array(generalValidationFields.file(FileFieldValidation.image)).optional(),
        tags: z.array(generalValidationFields.id).optional(),
    }).superRefine((args, ctx) => {
        if (!args.files?.length && !args.content) {
            ctx.addIssue({
                code: "custom",
                path: ["content"],
                message: "Content is required"
            })
        }
        if (args.tags?.length) {
            const uniquetags = [...new Set(args.tags)]
            if (uniquetags.length != args.tags.length) {
                ctx.addIssue({
                    code: "custom",
                    path: ['tags'],
                    message: "Duplicated tag"
                })
            }
        }
    })
}

export const replyOnComment = {
    params: z.strictObject({
        postId: generalValidationFields.id,
        commentId: generalValidationFields.id,
    }),
    body:createComment.body
}