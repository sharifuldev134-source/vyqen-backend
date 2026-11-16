import { Model } from 'mongoose';

export type ICategory = {
  name: string;
  designCount?: number;
  displayOrder?: number;
  isActive?: boolean;
  type?: string;
};

export type CategoryModel = Model<ICategory>;

export type ICategoryFilters = {
  searchTerm?: string;
  name?: string;
  isActive?: boolean | string;
};
