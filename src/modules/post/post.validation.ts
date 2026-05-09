import { z } from 'zod'
import { AvailabilityEnum } from '../../common/enums'
import { generalValidationFields } from '../../common/validation'
import { FileFieldValidation } from '../../common/utils/multer'

export const createPost = {
    body: z.strictObject({
        content: z.string().optional(),
        files: z.array(generalValidationFields.file(FileFieldValidation.image)).optional(),
        tags: z.array(generalValidationFields.id).optional(),
        availability: z.coerce.number().default(AvailabilityEnum.PUBLIC)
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
            // for (const tag of args.tags) {
            //     if (!Types.ObjectId.isValid(tag)) {
            //         ctx.addIssue({
            //             code: "custom",
            //             path: ['tags'],
            //             message: `Invalid tagged objectId ${tag}`
            //         })
            //     }
            // }
        }
    })
}

export const updatePost = {
    params: z.strictObject({
        postId: generalValidationFields.id
    }),
    body: z.strictObject({
        content: z.string().optional(),
        removeFiles: z.array(z.string()).optional(),
        removeTags: z.array(z.string()).optional(),
        files: z.array(generalValidationFields.file(FileFieldValidation.image)).optional(),
        tags: z.array(generalValidationFields.id).optional(),
        availability: z.coerce.number().optional()
    }).superRefine((args, ctx) => {
        if (!Object.values(args)?.length) {
            ctx.addIssue({
                code: "custom",
                message: "Insert data to update"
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

export const reactPost = {
    params: z.strictObject({
        postId: generalValidationFields.id
    }),
    query: z.strictObject({
        react: z.coerce.number()
    })

}