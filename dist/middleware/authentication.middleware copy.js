"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Authentication = void 0;
const exceptions_1 = require("../common/exceptions");
const services_1 = require("../common/services");
const enums_1 = require("../common/enums");
const Authentication = (tokenType = enums_1.TokenTypeEnum.ACCESS) => {
    return async (req, res, next) => {
        const tokenservice = new services_1.TokenService();
        const [key, credential] = req.headers?.authorization?.split(" ") || [];
        if (!key || !credential) {
            throw new exceptions_1.BadRequestException('Missing authorization parts');
        }
        switch (key) {
            case "Basic":
                break;
            default:
                const { decode, user } = await tokenservice.decodeToken({ token: credential, tokenType });
                req.user = user;
                req.decode = decode;
                break;
        }
        next();
    };
};
exports.Authentication = Authentication;
