import admin from 'firebase-admin'
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export class NotficationService {
    private client: admin.app.App
    constructor() {
        var serviceAccount = JSON.parse(readFileSync(resolve('./src/config/c45-ofline-app-firebase-adminsdk-fbsvc-b2a850e2a1.json')) as unknown as string);
        this.client = admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
    }

    async sendNotfication({
        token,
        data
    }: {
        token: string,
        data: { title: string, body: string }
    }) {
        const message = {
            token,
            data
        }
        return await this.client.messaging().send(message)
    }
     async sendNotfications({
        tokens,
        data
    }: {
        tokens: string[],
        data: { title: string, body: string }
    }) {
        await Promise.allSettled(
            tokens.map(token=>{
                return this.sendNotfication({token,data})
            })
        )
    }
}
export const notficationService = new NotficationService()