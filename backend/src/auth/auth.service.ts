// Purpose: AuthService. Registration (always Viewer), bcrypt login, JWT issuing.
// Connects to: AuthController, UsersService (Viewer role + presentUser), AuditService, JwtStrategy (verifies tokens).
// Login failures use one generic message so attackers cannot enumerate registered emails.
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UsersService, presentUser } from '../users/users.service';
import { AuditService } from '../audit/audit.service';

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  private sign(user: User & { role?: { name: string } }) {
    const roleName = user.role?.name || '';
    return this.jwtService.sign({ sub: user.id, email: user.email, roleName });
  }

  async register(dto: RegisterDto, ipAddress?: string | null) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) throw new ConflictException('An account with this email already exists.');

    const viewerRole = await this.usersService.getViewerRole();
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const saved = await this.usersRepo.save(
      this.usersRepo.create({
        email,
        fullName: dto.fullName.trim(),
        passwordHash,
        roleId: viewerRole.id,
        isActive: true,
      }),
    );
    const user = await this.usersService.findById(saved.id);
    await this.audit.record({
      actorId: user.id, action: 'auth.register', entityType: 'user', entityId: user.id,
      metadata: { email }, ipAddress,
    });
    return { accessToken: this.sign(user), user: presentUser(user) };
  }

  async login(dto: LoginDto, ipAddress?: string | null) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersRepo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user) {
      await this.audit.record({ actorId: null, action: 'auth.login_failed', entityType: 'user', metadata: { email, reason: 'unknown_email' }, ipAddress });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if (!user.isActive) {
      await this.audit.record({ actorId: user.id, action: 'auth.login_failed', entityType: 'user', entityId: user.id, metadata: { reason: 'inactive' }, ipAddress });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      await this.audit.record({ actorId: user.id, action: 'auth.login_failed', entityType: 'user', entityId: user.id, metadata: { reason: 'bad_password' }, ipAddress });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    user.lastLoginAt = new Date();
    await this.usersRepo.save(user);
    await this.audit.record({ actorId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id, metadata: { email }, ipAddress });
    return { accessToken: this.sign(user), user: presentUser(user) };
  }
}
