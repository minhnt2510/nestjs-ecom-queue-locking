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

interface WalletChangeEmailProps {
  name: string;
  title: string;
  message: string;
  /** Số tiền biến động (dương: cộng ví, âm: trừ ví, 0: chỉ đổi trạng thái lệnh) */
  amount: number;
  /** Số dư sau biến động; không có thì không hiện dòng số dư */
  balanceAfter?: number | null;
  /** Đường dẫn tới trang ví của shop */
  link: string;
}

const vnd = (n: number) => `${Math.abs(n).toLocaleString('vi-VN')}đ`;

/** UC36: email báo biến động số dư ví của shop. */
export function WalletChangeEmail({
  name,
  title,
  message,
  amount,
  balanceAfter,
  link,
}: WalletChangeEmailProps) {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return (
    <Html>
      <Head />
      <Preview>{title}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>{title}</Heading>
          <Text style={paragraph}>
            Chào <strong>{name}</strong>, ví người bán của bạn vừa có biến động:
          </Text>
          <Section style={box}>
            {amount !== 0 && (
              <Text
                style={{
                  ...amountText,
                  color: amount > 0 ? '#15803d' : '#b31217',
                }}
              >
                {sign}
                {vnd(amount)}
              </Text>
            )}
            <Text style={muted}>{message}</Text>
            {balanceAfter != null && (
              <Text style={muted}>
                Số dư sau giao dịch: {vnd(balanceAfter)}
              </Text>
            )}
          </Section>
          <Button href={link} style={button}>
            Xem ví người bán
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
const heading = { fontSize: '22px', lineHeight: '28px', color: '#0f172a' };
const paragraph = { fontSize: '15px', lineHeight: '24px', color: '#334155' };
const box = {
  backgroundColor: '#f8fafc',
  borderRadius: '8px',
  padding: '16px',
  textAlign: 'center' as const,
  margin: '16px 0',
};
const amountText = { fontSize: '20px', fontWeight: 'bold', margin: '0' };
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
