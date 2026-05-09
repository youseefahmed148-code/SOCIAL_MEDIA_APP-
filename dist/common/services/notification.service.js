"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notficationService = exports.NotficationService = void 0;
const firebase_admin_1 = __importDefault(require("firebase-admin"));
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
class NotficationService {
    client;
    constructor() {
        var serviceAccount = JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.resolve)('./src/config/c45-ofline-app-firebase-adminsdk-fbsvc-b2a850e2a1.json')));
        this.client = firebase_admin_1.default.initializeApp({
            credential: firebase_admin_1.default.credential.cert(serviceAccount)
        });
    }
    async sendNotfication({ token, data }) {
        const message = {
            token,
            data
        };
        return await this.client.messaging().send(message);
    }
    async sendNotfications({ tokens, data }) {
        await Promise.allSettled(tokens.map(token => {
            return this.sendNotfication({ token, data });
        }));
    }
}
exports.NotficationService = NotficationService;
exports.notficationService = new NotficationService();
