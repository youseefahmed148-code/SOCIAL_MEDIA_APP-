
import { Types } from 'mongoose'
import { z } from 'zod'

export const generalValidationFields = {
    id:z.string().refine(value=>{return Types.ObjectId.isValid(value),"Invalid objectId"}),
    email: z.email(),
    password: z.string().regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*\W).{8,16}$/),
    username: z.string().min(2).max(25),
    phone: z.string().regex(/^(01|00201|\+201)[0-25]\d{8}$/),
    otp: z.string().regex(/^\d{6}$/),
    confirmPassword: z.string(),
    gender: z.enum(["male", "female"]),
    file: function (mimetype: string[]) {
        return z.strictObject({
            fieldname: z.string(),
            originalname: z.string(),
            encoding: z.string(),
            mimetype: z.enum(mimetype),
            buffer: z.any().optional(),
            path: z.string().optional(),
            size: z.number(),
        }).superRefine((args, ctx) => {
            if (!args.path && !args.buffer) {
                ctx.addIssue({
                    code: "custom",
                    path: ['buffer'],
                    message: "buffer is required"
                })
            }
        })
    }
}

export const paginationValidationSchema ={
    query:z.strictObject({
        page:z.coerce.number().optional(),
        size:z.coerce.number().optional(),
        search:z.string().optional(),
    })
}

export type paginateDto = z.infer<typeof paginationValidationSchema.query>