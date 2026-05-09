import { Types } from "mongoose";
import { GenderEnum, ProviderEnum, RoleEnum } from "../enums";

export interface IUser {
    firstName: string;
    lastName: string;
    username?: string;
    email: string;
    password: string;
    phone?: string;
    profilePictures?: string;
    profileCoverPictures?: string[];

    friends?: Types.ObjectId[] | IUser[];
    gender: GenderEnum;
    role: RoleEnum;
    provider: ProviderEnum;

    changeCredentialsTime?: Date;
    DOB?: Date;
    confirmEmail?: Date;

    createdAt?: Date;
    deletedAt?: Date,
    restoredAt?: Date,
    updatedAt?: Date;

}
