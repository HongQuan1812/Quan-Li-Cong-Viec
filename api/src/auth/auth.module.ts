/* Module nhóm API auth. Toàn cục: module khác dùng @RequireLogin / @RequireAdmin mà không phải import lại. */
import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { GoogleOAuthService } from './google-oauth.service';

@Global()
@Module({ controllers: [AuthController], providers: [AuthService, AuthGuard, GoogleOAuthService], exports: [AuthService, AuthGuard, GoogleOAuthService] })
export class AuthModule {}
