// Purpose: UsersService. Profile, admin user list, role changes, activation and assignable-analyst list.
// Connects to: UsersController, AuthService (register uses Viewer role), JwtStrategy, IncidentsService.
// Safety rules: an Administrator cannot demote/deactivate themselves, and the system always
// keeps at least one active Administrator.
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import * as bcrypt from "bcrypt";
import { User } from "./entities/user.entity";
import { Role } from "../roles/entities/role.entity";
import {
  UpdateRoleDto,
  UpdateStatusDto,
  UpdateUserDto,
} from "./dto/update-user.dto";
import { CreateUserDto as CreateAdminUserDto } from "./dto/create-user.dto";
import { ROLE_ADMIN, ROLE_ANALYST, ROLE_VIEWER } from "../common/constants";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";

export function presentUser(user: User) {
  // passwordHash is select:false, but we never leak it even if a query selected it.
  const { passwordHash: _hidden, ...rest } = user as User & {
    passwordHash?: string;
  };
  return {
    ...rest,
    role: user.role ? { id: user.role.id, name: user.role.name } : undefined,
  };
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Role) private readonly rolesRepo: Repository<Role>,
    private readonly audit: AuditService,
  ) {}

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findOne({
      where: { id },
      relations: { role: true },
    });
    if (!user) throw new NotFoundException("User not found.");
    return user;
  }

  async getProfile(userId: string) {
    return presentUser(await this.findById(userId));
  }

  async getViewerRole(): Promise<Role> {
    const role = await this.rolesRepo.findOne({ where: { name: ROLE_VIEWER } });
    if (!role) {
      throw new BadRequestException(
        "Viewer role is not seeded yet. Run `npm run migration:run` then `npm run seed` in the backend folder.",
      );
    }
    return role;
  }

  async list(query: { page?: number; limit?: number; search?: string }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const qb = this.usersRepo
      .createQueryBuilder("user")
      .leftJoinAndSelect("user.role", "role")
      .orderBy("user.createdAt", "DESC");
    if (query.search) {
      qb.andWhere("(user.email ILIKE :s OR user.full_name ILIKE :s)", {
        s: `%${query.search}%`,
      });
    }
    const [users, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data: users.map(presentUser),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async assignable() {
    const users = await this.usersRepo.find({
      where: [
        { role: { name: ROLE_ANALYST }, isActive: true },
        { role: { name: ROLE_ADMIN }, isActive: true },
      ],
      relations: { role: true },
      order: { fullName: "ASC" },
    });
    return users.map(presentUser);
  }

  async createByAdmin(dto: CreateAdminUserDto, actor: AuthenticatedUser) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing)
      throw new ConflictException("A user with this email already exists.");
    const role = await this.rolesRepo.findOne({ where: { id: dto.roleId } });
    if (!role) throw new BadRequestException("Role not found.");
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.usersRepo.save(
      this.usersRepo.create({
        email,
        fullName: dto.fullName.trim(),
        passwordHash,
        roleId: role.id,
        isActive: true,
      }),
    );
    await this.audit.record({
      actorId: actor.userId,
      action: "user.created",
      entityType: "user",
      entityId: user.id,
      metadata: { email, role: role.name },
    });
    return presentUser(await this.findById(user.id));
  }

  async updateInfo(id: string, dto: UpdateUserDto, actor: AuthenticatedUser) {
    const user = await this.findById(id);
    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const clash = await this.usersRepo.findOne({ where: { email } });
      if (clash && clash.id !== id)
        throw new ConflictException("A user with this email already exists.");
      user.email = email;
    }
    if (dto.fullName) user.fullName = dto.fullName.trim();
    await this.usersRepo.save(user);
    await this.audit.record({
      actorId: actor.userId,
      action: "user.updated",
      entityType: "user",
      entityId: id,
    });
    return presentUser(await this.findById(id));
  }

  private async countActiveAdmins(excludeUserId?: string): Promise<number> {
    const qb = this.usersRepo
      .createQueryBuilder("user")
      .innerJoin("user.role", "role")
      .where("role.name = :name AND user.is_active = true", {
        name: ROLE_ADMIN,
      });
    if (excludeUserId) qb.andWhere("user.id != :id", { id: excludeUserId });
    return qb.getCount();
  }

  async changeRole(id: string, dto: UpdateRoleDto, actor: AuthenticatedUser) {
    const user = await this.findById(id);
    let role: Role | null = null;
    if (dto.roleId !== undefined)
      role = await this.rolesRepo.findOne({ where: { id: dto.roleId } });
    else if (dto.roleName)
      role = await this.rolesRepo.findOne({ where: { name: dto.roleName } });
    if (!role)
      throw new BadRequestException("A valid roleName or roleId is required.");

    const isDemotingAdmin =
      user.role.name === ROLE_ADMIN &&
      role.name !== ROLE_ADMIN &&
      user.isActive;
    if (isDemotingAdmin) {
      if (actor.userId === id) {
        throw new BadRequestException(
          "You cannot demote your own Administrator account.",
        );
      }
      if ((await this.countActiveAdmins(id)) === 0) {
        throw new BadRequestException(
          "The system must keep at least one active Administrator.",
        );
      }
    }
    const previousRole = user.role.name;
    user.role = role;
    user.roleId = role.id;
    await this.usersRepo.save(user);
    await this.audit.record({
      actorId: actor.userId,
      action: "user.role_changed",
      entityType: "user",
      entityId: id,
      metadata: { from: previousRole, to: role.name },
    });
    return presentUser(await this.findById(id));
  }

  async setStatus(id: string, dto: UpdateStatusDto, actor: AuthenticatedUser) {
    const user = await this.findById(id);
    if (!dto.isActive) {
      if (actor.userId === id) {
        throw new BadRequestException(
          "You cannot deactivate your own account.",
        );
      }
      if (
        user.role.name === ROLE_ADMIN &&
        user.isActive &&
        (await this.countActiveAdmins(id)) === 0
      ) {
        throw new BadRequestException(
          "The system must keep at least one active Administrator.",
        );
      }
    }
    user.isActive = dto.isActive;
    await this.usersRepo.save(user);
    await this.audit.record({
      actorId: actor.userId,
      action: dto.isActive ? "user.activated" : "user.deactivated",
      entityType: "user",
      entityId: id,
    });
    return presentUser(await this.findById(id));
  }
}
