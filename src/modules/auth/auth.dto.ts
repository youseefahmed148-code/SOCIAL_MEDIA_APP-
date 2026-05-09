import { z } from 'zod'
import { confirmEmail, login, reSendConfirmEmail, signup } from './auth.validation'


export type LoginDto = z.infer<typeof login.body>
export type confirmEmailDto = z.infer<typeof confirmEmail.body>
export type reSendConfirmEmailDto = z.infer<typeof reSendConfirmEmail.body>
export type SignupDto = z.infer<typeof signup.body>