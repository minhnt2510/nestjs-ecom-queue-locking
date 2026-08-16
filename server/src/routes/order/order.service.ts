import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../shared/messages/index.js';
import { OrderRepository } from '../../shared/repositories/order.repository.js';
import { CreateOrderDto } from './dto/order.dto.js';

@Injectable()
export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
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

  create(dto: CreateOrderDto, userId: number) {
    return this.orderRepository.createOrder(userId, dto.cartItemIds);
  }

  cancel(id: number, userId: number) {
    return this.orderRepository.cancelOrder(id, userId);
  }
}
