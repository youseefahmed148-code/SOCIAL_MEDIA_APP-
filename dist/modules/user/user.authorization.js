"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.endpoint = void 0;
const enums_1 = require("../../common/enums");
exports.endpoint = {
    profile: [enums_1.RoleEnum.USER],
    softDelete: [enums_1.RoleEnum.USER],
    hardDelete: [enums_1.RoleEnum.ADMIN],
};
