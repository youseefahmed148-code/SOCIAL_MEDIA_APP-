import { RoleEnum } from "../../common/enums";

export const endpoint ={
    profile:[RoleEnum.USER],
    softDelete: [RoleEnum.USER],
    hardDelete: [RoleEnum.ADMIN],
}