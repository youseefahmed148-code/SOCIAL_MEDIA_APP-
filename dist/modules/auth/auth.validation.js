"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.forget_Password = exports.signup = exports.login = exports.confirmEmail = exports.reSendConfirmEmail = void 0;
const zod_1 = require("zod");
const validation_1 = require("../../common/validation");
exports.reSendConfirmEmail = {
    body: zod_1.z.object({
        email: validation_1.generalValidationFields.email,
    })
};
exports.confirmEmail = {
    body: exports.reSendConfirmEmail.body.safeExtend({
        otp: validation_1.generalValidationFields.otp,
    })
};
exports.login = {
    body: exports.reSendConfirmEmail.body.safeExtend({
        password: validation_1.generalValidationFields.password,
        FCM: zod_1.z.string().optional(),
    })
};
exports.signup = {
    body: exports.login.body.safeExtend({
        username: validation_1.generalValidationFields.username,
        phone: validation_1.generalValidationFields.phone.optional(),
        confirmPassword: validation_1.generalValidationFields.confirmPassword,
    }).refine((data) => {
        return data.password === data.confirmPassword;
    }, { error: 'password mismatch with confirm password' })
};
exports.forget_Password = {
    body: zod_1.z.object({
        email: validation_1.generalValidationFields.email
    })
};
