import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components';

interface NoticeEmailProps {
  heading: string;
  lines: string[];
  cta?: { label: string; href: string };
}

/** Email thông báo ngắn dùng chung (vd. kết quả duyệt hồ sơ mở shop — UC28). */
export function NoticeEmail({ heading, lines, cta }: NoticeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{heading}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={headingStyle}>{heading}</Heading>
          {lines.map((line, i) => (
            <Text key={i} style={paragraph}>
              {line}
            </Text>
          ))}
          {cta && (
            <Button href={cta.href} style={button}>
              {cta.label}
            </Button>
          )}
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
const headingStyle = { fontSize: '22px', lineHeight: '28px', color: '#0f172a' };
const paragraph = { fontSize: '15px', lineHeight: '24px', color: '#334155' };
const button = {
  backgroundColor: '#b31217',
  color: '#ffffff',
  borderRadius: '6px',
  padding: '12px 24px',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
};
