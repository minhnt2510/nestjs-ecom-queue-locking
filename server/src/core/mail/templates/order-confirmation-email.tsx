import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components';

export interface OrderEmailItem {
  productName: string;
  skuValue: string;
  quantity: number;
  price: number;
}

interface OrderConfirmationEmailProps {
  name: string;
  orderId: number;
  items: OrderEmailItem[];
  total: number;
}

export function formatVnd(value: number): string {
  return (
    '₫' + Math.round(value).toLocaleString('vi-VN')
  );
}

export function OrderConfirmationEmail({
  name,
  orderId,
  items,
  total,
}: OrderConfirmationEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>
        Đơn hàng #{String(orderId)} của bạn đã được tạo thành công
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>
            Xác nhận đơn hàng #{String(orderId)}
          </Heading>
          <Text style={paragraph}>
            Chào <strong>{name}</strong>, cảm ơn bạn đã đặt hàng trên sàn.
            Đơn hàng <strong>#{String(orderId)}</strong> đang chờ người bán xác
            nhận.
          </Text>

          <Section style={itemsSection}>
            <table style={table}>
              <thead>
                <tr>
                  <th style={th}>Sản phẩm</th>
                  <th style={thRight}>Số lượng</th>
                  <th style={thRight}>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td style={td}>
                      {item.productName}
                      <br />
                      <span style={muted}>{item.skuValue}</span>
                    </td>
                    <td style={tdRight}>× {item.quantity}</td>
                    <td style={tdRight}>
                      {formatVnd(item.price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={totalRow}>
              <span>Tổng tiền</span>
              <strong>{formatVnd(total)}</strong>
            </div>
          </Section>

          <Text style={paragraph}>
            Bạn có thể theo dõi trạng thái đơn hàng trong mục{' '}
            <strong>Đơn mua</strong> của tài khoản.
          </Text>
          <Button href="https://localhost:3000/orders" style={button}>
            Xem đơn hàng
          </Button>
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: '#f6f9fc',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  padding: '40px 0',
};

const container = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  padding: '32px',
  maxWidth: '560px',
};

const heading = {
  fontSize: '22px',
  lineHeight: '28px',
  color: '#0f172a',
};

const paragraph = {
  fontSize: '15px',
  lineHeight: '24px',
  color: '#334155',
};

const itemsSection = {
  backgroundColor: '#f8fafc',
  borderRadius: '8px',
  padding: '16px',
  margin: '16px 0',
};

const table = {
  width: '100%',
  borderCollapse: 'collapse' as const,
};

const th = {
  textAlign: 'left' as const,
  fontSize: '12px',
  textTransform: 'uppercase' as const,
  color: '#64748b',
  padding: '6px 0',
  borderBottom: '1px solid #e2e8f0',
};

const thRight = {
  ...th,
  textAlign: 'right' as const,
};

const td = {
  fontSize: '14px',
  color: '#0f172a',
  padding: '8px 0',
  borderBottom: '1px solid #e2e8f0',
};

const tdRight = {
  ...td,
  textAlign: 'right' as const,
};

const muted = {
  fontSize: '12px',
  color: '#64748b',
};

const totalRow = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingTop: '12px',
  fontSize: '16px',
  color: '#0f172a',
};

const button = {
  backgroundColor: '#b31217',
  color: '#ffffff',
  borderRadius: '6px',
  padding: '12px 24px',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
  marginTop: '8px',
};
