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

interface OrderStatusEmailProps {
  name: string;
  orderId: number;
  statusLabel: string;
  statusNote: string;
}

export function OrderStatusEmail({
  name,
  orderId,
  statusLabel,
  statusNote,
}: OrderStatusEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>
        Đơn hàng #{String(orderId)} của bạn đang ở trạng thái: {statusLabel}
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>
            Cập nhật trạng thái đơn hàng #{String(orderId)}
          </Heading>
          <Text style={paragraph}>
            Chào <strong>{name}</strong>, đơn hàng{' '}
            <strong>#{String(orderId)}</strong> của bạn hiện đang ở trạng thái:
          </Text>
          <Section style={statusSection}>
            <Text style={statusText}>{statusLabel}</Text>
            <Text style={muted}>{statusNote}</Text>
          </Section>
          <Button href="https://localhost:3000/orders" style={button}>
            Theo dõi đơn hàng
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
  maxWidth: '520px',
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

const statusSection = {
  backgroundColor: '#f8fafc',
  borderRadius: '8px',
  padding: '16px',
  textAlign: 'center' as const,
  margin: '16px 0',
};

const statusText = {
  fontSize: '18px',
  fontWeight: 'bold',
  color: '#b31217',
  margin: '0',
};

const muted = {
  fontSize: '13px',
  color: '#64748b',
  marginTop: '6px',
  marginBottom: '0',
};

const button = {
  backgroundColor: '#b31217',
  color: '#ffffff',
  borderRadius: '6px',
  padding: '12px 24px',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
};
