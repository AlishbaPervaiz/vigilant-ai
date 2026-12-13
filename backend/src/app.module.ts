// Purpose: AppModule (root module). Registers config, TypeORM, throttler and every feature module.
// Connects to: main.ts (bootstrap), data-source.ts (shared DB options), all feature modules.
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions } from './database/data-source';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { RolesModule } from './roles/roles.module';
import { NetworkEventsModule } from './network-events/network-events.module';
import { AnalysisModule } from './analysis/analysis.module';
import { IncidentsModule } from './incidents/incidents.module';
import { AuditModule } from './audit/audit.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    TypeOrmModule.forRoot(dataSourceOptions),
    RolesModule,
    AuditModule,
    UsersModule,
    AuthModule,
    NetworkEventsModule,
    AnalysisModule,
    NotificationsModule,
    IncidentsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
