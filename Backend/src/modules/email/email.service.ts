import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly transporter: Transporter;
  private readonly sender: string;
  private readonly frontendUrl: string;

  constructor(config: ConfigService) {
    const user = config.get<string>('SMTP_USER');
    const password = config.get<string>('SMTP_PASSWORD');
    this.sender = config.getOrThrow<string>('EMAIL_FROM');
    this.frontendUrl = config.getOrThrow<string>('FRONTEND_URL');
    this.transporter = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port: config.getOrThrow<number>('SMTP_PORT'),
      secure: config.get<boolean>('SMTP_SECURE', false),
      ...(user && password ? { auth: { user, pass: password } } : {}),
    });
  }

  sendVerification(email: string, token: string): Promise<void> {
    const link = new URL('/verify-email', this.frontendUrl);
    link.hash = new URLSearchParams({ token }).toString();

    return this.send({
      to: email,
      subject: 'Verify your Heartely account',
      text: `Verify your Heartely account: ${link.toString()}`,
      html: `<p>Verify your Heartely account:</p><p><a href="${link.toString()}">Verify email</a></p>`,
    });
  }

  sendPasswordReset(email: string, token: string): Promise<void> {
    const link = new URL('/reset-password', this.frontendUrl);
    link.hash = new URLSearchParams({ token }).toString();

    return this.send({
      to: email,
      subject: 'Reset your Heartely password',
      text: `Reset your Heartely password: ${link.toString()}`,
      html: `<p>Reset your Heartely password:</p><p><a href="${link.toString()}">Reset password</a></p>`,
    });
  }

  private async send(message: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    await this.transporter.sendMail({
      from: this.sender,
      ...message,
    });
  }
}
