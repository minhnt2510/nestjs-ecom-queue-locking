import { Module } from '@nestjs/common';
import { HashingService } from '../auth/services/hashing.service.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';
import { SellerApplicationController } from './seller-application.controller.js';
import { SellerApplicationService } from './seller-application.service.js';
import { ProfileController } from './profile/profile.controller.js';
import { ProfileService } from './profile/profile.service.js';
import { AddressController } from './address/address.controller.js';
import { AddressService } from './address/address.service.js';
import { WishlistController } from './wishlist/wishlist.controller.js';
import { WishlistService } from './wishlist/wishlist.service.js';

/** Tài khoản người dùng: quản lý user, hồ sơ mở shop, hồ sơ cá nhân, sổ địa chỉ, danh sách yêu thích. */
@Module({
  controllers: [
    UserController,
    SellerApplicationController,
    ProfileController,
    AddressController,
    WishlistController,
  ],
  providers: [
    UserService,
    HashingService,
    SellerApplicationService,
    ProfileService,
    AddressService,
    WishlistService,
  ],
})
export class UserModule {}
