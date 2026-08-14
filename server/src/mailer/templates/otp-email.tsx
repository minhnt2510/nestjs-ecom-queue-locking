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

interface OtpEmailProps {
  email: string;
  code: string;
  type: string;
}

export function OtpEmail({ email, code, type }: OtpEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Mã xác thực của bạn là {code}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>Xác thực tài khoản</Heading>
          <Text style={paragraph}>
            Chào {email}, dưới đây là mã xác thực cho yêu cầu{' '}
            <strong>{type}</strong> của bạn:
          </Text>
          <Section style={codeSection}>
            <Text style={codeText}>{code}</Text>
          </Section>
          <Text style={paragraph}>
            Mã có hiệu lực trong 5 phút. Nếu bạn không thực hiện yêu cầu này,
            hãy bỏ qua email.
          </Text>
          <Button href="https://localhost:3000" style={button}>
            Truy cập website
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
  maxWidth: '480px',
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

const codeSection = {
  backgroundColor: '#f1f5f9',
  borderRadius: '6px',
  padding: '16px',
  textAlign: 'center' as const,
};

const codeText = {
  fontSize: '32px',
  fontWeight: 'bold',
  letterSpacing: '8px',
  color: '#0f172a',
  margin: '0',
};

const button = {
  backgroundColor: '#2563eb',
  color: '#ffffff',
  borderRadius: '6px',
  padding: '12px 24px',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
  marginTop: '16px',
};
