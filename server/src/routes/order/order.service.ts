import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../shared/messages/index.js';
import { OrderRepository } from '../../shared/repositories/order.repository.js';
import { UserRepository } from '../../shared/repositories/user.repository.js';
import { MailService } from '../../shared/services/mail.service.js';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto.js';

interface OrderWithSnapshots {
  id: number;
  snapshots: Array<{
    productName: string;
    skuValue: string;
    quantity: number;
    price: number;
  }>;
}

@Injectable()
export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly userRepository: UserRepository,
    private readonly mailService: MailService,
    private readonly messageService: MessageService,
  ) {}

  async findAll(userId: number) {
    return this.orderRepository.findByUserId(userId);
  }

  async findOne(id: number, userId: number) {
    const order = await this.orderRepository.findByIdForUser(id, userId);
    if (!order) {
      throw new NotFoundException(this.messageService.t('orderNotFound'));
    }
    return order;
  }

  /** Danh sách đơn cho seller/admin (đơn chứa sản phẩm của shop). */
  findAllManage(userId: number, roleName: string) {
    return this.orderRepository.findAllManage(userId, roleName);
  }

  updateStatus(
    id: number,
    dto: UpdateOrderStatusDto,
    userId: number,
    roleName: string,
  ) {
    return this.orderRepository.updateStatus(id, dto.status, userId, roleName);
  }

  async create(dto: CreateOrderDto, userId: number) {
    const order = await this.orderRepository.createOrder(userId, dto.cartItemIds, {
      shippingName: dto.shippingName,
      shippingPhone: dto.shippingPhone,
      shippingAddress: dto.shippingAddress,
    });
    // Gửi email xác nhận — chạy nền, không làm chậm response
    if (order) {
      void this.sendConfirmationEmail(order, userId);
    }
    return order;
  }

  cancel(id: number, userId: number) {
    return this.orderRepository.cancelOrder(id, userId);
  }

  private async sendConfirmationEmail(order: OrderWithSnapshots, userId: number) {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) return;
      await this.mailService.sendOrderConfirmationEmail(user.email, {
        name: user.name,
        orderId: order.id,
        items: order.snapshots.map((s) => ({
          productName: s.productName,
          skuValue: s.skuValue,
          quantity: s.quantity,
          price: s.price,
        })),
        total: order.snapshots.reduce(
          (sum, s) => sum + s.price * s.quantity,
          0,
        ),
      });
    } catch {
      // Lỗi email không được làm hỏng luồng tạo đơn
    }
  }
}
