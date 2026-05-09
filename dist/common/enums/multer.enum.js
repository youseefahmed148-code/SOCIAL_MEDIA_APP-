"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadApproachEnum = exports.storageApproachEnum = void 0;
var storageApproachEnum;
(function (storageApproachEnum) {
    storageApproachEnum[storageApproachEnum["MEMORY"] = 0] = "MEMORY";
    storageApproachEnum[storageApproachEnum["DISK"] = 1] = "DISK";
})(storageApproachEnum || (exports.storageApproachEnum = storageApproachEnum = {}));
var UploadApproachEnum;
(function (UploadApproachEnum) {
    UploadApproachEnum[UploadApproachEnum["SMALL"] = 0] = "SMALL";
    UploadApproachEnum[UploadApproachEnum["LARGE"] = 1] = "LARGE";
})(UploadApproachEnum || (exports.UploadApproachEnum = UploadApproachEnum = {}));
