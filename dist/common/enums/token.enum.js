"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logoutEnum = exports.TokenTypeEnum = void 0;
var TokenTypeEnum;
(function (TokenTypeEnum) {
    TokenTypeEnum[TokenTypeEnum["ACCESS"] = 0] = "ACCESS";
    TokenTypeEnum[TokenTypeEnum["REFRESH"] = 1] = "REFRESH";
})(TokenTypeEnum || (exports.TokenTypeEnum = TokenTypeEnum = {}));
var logoutEnum;
(function (logoutEnum) {
    logoutEnum[logoutEnum["ALL"] = 0] = "ALL";
    logoutEnum[logoutEnum["oNLY"] = 1] = "oNLY";
})(logoutEnum || (exports.logoutEnum = logoutEnum = {}));
