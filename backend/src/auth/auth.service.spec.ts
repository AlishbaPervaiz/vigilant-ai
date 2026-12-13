// Purpose: Unit tests for registration DTO validation (password policy, email format).
// Connects to: register.dto.ts. The "cannot register as Administrator" rule is enforced by
// ValidationPipe(forbidNonWhitelisted) + the absence of a role field, and is covered end-to-end
// in test/app.e2e-spec.ts. Run with `npm test` in backend/.
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './dto/register.dto';

describe('RegisterDto', () => {
  it('accepts a valid registration payload', async () => {
    const dto = plainToInstance(RegisterDto, {
      email: 'learner@example.com',
      fullName: 'Test Learner',
      password: 'StrongPass123',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects short passwords and passwords without digits', async () => {
    const short = plainToInstance(RegisterDto, {
      email: 'learner@example.com',
      fullName: 'Test Learner',
      password: 'Ab1',
    });
    expect((await validate(short)).length).toBeGreaterThan(0);

    const noDigit = plainToInstance(RegisterDto, {
      email: 'learner@example.com',
      fullName: 'Test Learner',
      password: 'OnlyLettersHere',
    });
    expect((await validate(noDigit)).length).toBeGreaterThan(0);
  });

  it('rejects invalid emails', async () => {
    const dto = plainToInstance(RegisterDto, {
      email: 'not-an-email',
      fullName: 'Test Learner',
      password: 'StrongPass123',
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('has no role property (public registration can never create an Administrator)', () => {
    const dto = plainToInstance(RegisterDto, {
      email: 'learner@example.com',
      fullName: 'Test Learner',
      password: 'StrongPass123',
    }) as unknown as Record<string, unknown>;
    expect('role' in dto).toBe(false);
    expect('roleId' in dto).toBe(false);
  });
});
