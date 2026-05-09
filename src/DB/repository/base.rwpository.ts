import { AnyKeys, CreateOptions, DeleteResult, FlattenMaps, HydratedDocument, Model, PopulateOptions, ProjectionType, QueryFilter, QueryOptions, Types, UpdateQuery, UpdateResult, UpdateWithAggregationPipeline } from "mongoose";
import { IPaginate, IUser } from "../../common/interfaces";
import { UpdateOptions } from "mongodb";


export class DatabaseRepository<TRawDoc> {

    constructor(protected readonly model: Model<TRawDoc>) { }

    async create({
        data,
    }: {
        data: AnyKeys<TRawDoc>,
    }): Promise<HydratedDocument<TRawDoc>>;

    async create({
        data,
        options
    }: {
        data: AnyKeys<TRawDoc>[],
        options?: CreateOptions | undefined
    }): Promise<HydratedDocument<TRawDoc>[]>;

    async create({
        data,
        options
    }: {
        data: AnyKeys<TRawDoc> | AnyKeys<TRawDoc>[],
        options?: CreateOptions | undefined
    }): Promise<HydratedDocument<TRawDoc>[] | HydratedDocument<TRawDoc>> {
        return await this.model.create(data as any, options)
    }

    async insertMany({
        data,
    }: {
        data: AnyKeys<TRawDoc>[],
    }): Promise<HydratedDocument<TRawDoc>[]> {
        return await this.model.insertMany(data as any) as HydratedDocument<TRawDoc>[]
    }

    async createOne({
        data,
        options
    }: {
        data: AnyKeys<TRawDoc>,
        options?: CreateOptions | undefined
    }): Promise<HydratedDocument<TRawDoc>> {
        const [doc] = await this.create({ data: [data], options })
        return doc as HydratedDocument<TRawDoc>
    }

    // Find

    async findOne({
        filter,
        porjection,
        options
    }: {
        filter?: QueryFilter<TRawDoc>,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> & { lean?: false } | null | undefined
    }): Promise<HydratedDocument<TRawDoc> | null>

    async findOne({
        filter,
        porjection,
        options
    }: {
        filter?: QueryFilter<TRawDoc>,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> & { lean?: true } | null | undefined
    }): Promise<null | FlattenMaps<TRawDoc>>

    async findOne({
        filter,
        porjection,
        options
    }: {
        filter?: QueryFilter<TRawDoc>,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> | null | undefined
    }): Promise<any> {
        const doc = this.model.findOne(filter, porjection)
        if (options?.populate) doc.populate(options.populate as PopulateOptions[]);
        if (options?.lean) doc.lean(options.lean);
        return await doc.exec()
    }

    async find({
        filter,
        porjection,
        options
    }: {
        filter?: QueryFilter<TRawDoc>,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> | null | undefined
    }): Promise<HydratedDocument<TRawDoc>[]> {
        const doc = this.model.find(filter, porjection)
        if (options?.populate) doc.populate(options.populate as PopulateOptions[]);
        if (options?.lean) doc.lean(options.lean);
        if (options?.skip) doc.skip(options.skip);
        if (options?.limit) doc.limit(options.limit);
        return await doc.exec()
    }

    async paginate({
        filter,
        porjection,
        options = {},
        page = 0,
        size = 5,
    }: {
        filter?: QueryFilter<TRawDoc>,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc>,
        page: number | string | undefined,
        size: number | string | undefined,
    }): Promise<IPaginate<TRawDoc>> {
        let count: number = -1;
        if (Number(page) > 0) {
            page = parseInt(page as string);
            size = parseInt(size as string);
            options.skip = (page - 1) * size;
            options.limit = size
            count = await this.model.countDocuments({ filter })
        }

        const docs = await this.find({ filter: filter || {}, porjection, options })
        return {
            docs,
            ...(Number(page) > 0 ? {
                currentPage: page,
                size,
                pages: Math.ceil(count / parseInt(size as string))
            } : {})
        }
    }

    async findById({
        _Id,
        porjection,
        options
    }: {
        _Id?: Types.ObjectId,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> & { lean: false } | null | undefined
    }): Promise<HydratedDocument<TRawDoc> | null>

    async findById({
        _Id,
        porjection,
        options
    }: {
        _Id?: Types.ObjectId,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> & { lean: true } | null | undefined
    }): Promise<null | FlattenMaps<TRawDoc>>

    async findById({
        _Id,
        porjection,
        options
    }: {
        _Id?: Types.ObjectId,
        porjection?: ProjectionType<TRawDoc> | null | undefined,
        options?: QueryOptions<TRawDoc> | null | undefined
    }): Promise<any> {
        const doc = this.model.findById(_Id, porjection)
        if (options?.populate) doc.populate(options.populate as PopulateOptions[]);
        if (options?.lean) doc.lean(options.lean);
        return await doc.exec()
    }

    // Update

    async findOneAndUpdate({
        filter,
        update,
        options = { new: true }
    }: {
        filter: QueryFilter<TRawDoc>,
        update: UpdateQuery<TRawDoc>,
        options?: QueryOptions<TRawDoc> | null
    }): Promise<HydratedDocument<TRawDoc> | null> {
        if (Array.isArray(update)) {
            update.push({ $set: { __v: { $add: ["$__v", 1] } } })
            return await this.model.findOneAndUpdate(filter, update, { ...options, updatePipeline: true })
        }
        return await this.model.findOneAndUpdate(filter, update,{ ...options, $inc: { __v: 1 } })
    }

    async finByIdAndUpdate({
        _Id,
        update,
        options = { new: true }
    }: {
        _Id: Types.ObjectId,
        update: UpdateQuery<TRawDoc>,
        options?: QueryOptions<TRawDoc> | null
    }): Promise<HydratedDocument<TRawDoc> | null> {
        return await this.model.findByIdAndUpdate(_Id, { ...update, $inc: { __v: 1 } }, options)
    }

    async updateOne({
        filter,
        update,
        options
    }: {
        filter: QueryFilter<TRawDoc>,
        update: UpdateQuery<TRawDoc> | UpdateWithAggregationPipeline,
        options?: UpdateOptions | null
    }): Promise<UpdateResult> {
        return await this.model.updateOne(filter, { ...update, $inc: { __v: 1 } }, options)
    }

    async updateMany({
        filter,
        update,
        options
    }: {
        filter: QueryFilter<TRawDoc>,
        update: UpdateQuery<TRawDoc> | UpdateWithAggregationPipeline,
        options?: UpdateOptions | null
    }): Promise<UpdateResult> {
        return await this.model.updateMany(filter, { ...update, $inc: { __v: 1 } }, options)
    }

    //Delete

    async findOneAndDelete({
        filter,
    }: {
        filter?: QueryFilter<TRawDoc>,
    }): Promise<HydratedDocument<IUser> | null> {
        return await this.model.findOneAndDelete(filter)
    }

    async findByIdAndDelete({
        _Id,
    }: {
        _Id?: Types.ObjectId,
    }): Promise<HydratedDocument<IUser> | null> {
        return await this.model.findByIdAndDelete(_Id)
    }

    async deleteOne({
        filter,
    }: {
        filter: QueryFilter<TRawDoc>,
    }): Promise<DeleteResult> {
        return await this.model.deleteOne(filter)
    }

    async deleteMany({
        filter,
    }: {
        filter: QueryFilter<TRawDoc>,
    }): Promise<DeleteResult> {
        return await this.model.deleteMany(filter)
    }


}