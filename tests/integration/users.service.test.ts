import { Types } from 'mongoose';
import { deleteUser, listUsers, updateUserRole } from '../../src/modules/users/users.service';
import { User } from '../../src/modules/users/user.model';
import { useTestDb } from '../helpers/db';
import { createUser } from '../helpers/factories';

useTestDb();

describe('users service', () => {
  it('refuses to let an admin change their own role', async () => {
    const admin = await createUser({ role: 'admin' });
    await expect(updateUserRole(admin.actor, admin.user.id, 'user')).rejects.toMatchObject({ status: 400 });
  });

  it('refuses to let an admin delete themselves', async () => {
    const admin = await createUser({ role: 'admin' });
    await expect(deleteUser(admin.actor, admin.user.id)).rejects.toMatchObject({ status: 400 });
  });

  it('returns 404 when changing the role of a missing user', async () => {
    const admin = await createUser({ role: 'admin' });
    await expect(updateUserRole(admin.actor, new Types.ObjectId().toString(), 'admin')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('promotes another user', async () => {
    const admin = await createUser({ role: 'admin' });
    const other = await createUser();
    expect((await updateUserRole(admin.actor, other.user.id, 'admin')).role).toBe('admin');
  });

  it('deletes another user', async () => {
    const admin = await createUser({ role: 'admin' });
    const other = await createUser();
    await deleteUser(admin.actor, other.user.id);
    expect(await User.findById(other.user.id)).toBeNull();
  });

  it('lists users with pagination', async () => {
    await createUser();
    await createUser();
    await createUser();
    const page = await listUsers({ page: 1, limit: 2 });
    expect(page).toMatchObject({ total: 3, totalPages: 2, page: 1, limit: 2 });
    expect(page.data).toHaveLength(2);
  });
});
