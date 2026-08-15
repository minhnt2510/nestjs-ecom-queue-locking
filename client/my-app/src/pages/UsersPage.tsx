import { useState, type CSSProperties } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../auth/AuthContext';
import {
  userControllerCreate,
  userControllerRemove,
  userControllerUpdate,
  useUserControllerFindAll,
} from '../api/users/users';
import { useRoleControllerFindAll } from '../api/roles/roles';
import type {
  RoleControllerFindAll200Item,
  UserControllerCreateBody,
  UserControllerFindAll200Item,
  UserControllerUpdateBody,
} from '../api/schemas';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { SelectField } from '../components/ui/SelectField';
import { Dialog } from '../components/ui/Dialog';

type User = UserControllerFindAll200Item;
type Role = RoleControllerFindAll200Item;

const createSchema = z.object({
  email: z.string().min(1, 'vui lòng nhập email').email('email không hợp lệ'),
  name: z.string().min(1, 'vui lòng nhập tên'),
  phoneNumber: z.string().min(1, 'vui lòng nhập số điện thoại'),
  password: z.string().min(6, 'mật khẩu tối thiểu 6 ký tự'),
  roleId: z.coerce.number().int().positive('vui lòng chọn vai trò'),
  status: z.enum(['ACTIVE', 'BLOCKED']),
});

type CreateForm = z.infer<typeof createSchema>;

const editSchema = z.object({
  name: z.string().min(1, 'vui lòng nhập tên'),
  phoneNumber: z.string().min(1, 'vui lòng nhập số điện thoại'),
  roleId: z.coerce.number().int().positive('vui lòng chọn vai trò'),
  status: z.enum(['ACTIVE', 'BLOCKED']),
});

type EditForm = z.infer<typeof editSchema>;

export function UsersPage() {
  const queryClient = useQueryClient();
  const usersQuery = useUserControllerFindAll({
    query: { select: (res) => res.data },
  });
  const rolesQuery = useRoleControllerFindAll({
    query: { select: (res) => res.data },
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const invalidateUsers = () =>
    queryClient.invalidateQueries({ queryKey: ['/users'] });

  const removeMutation = useMutation({
    mutationFn: (id: number) => userControllerRemove(id),
    onSuccess: () => {
      invalidateUsers();
      setDeleting(null);
      toast.success('đã xóa người dùng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'ACTIVE' | 'BLOCKED' }) =>
      userControllerUpdate(id, { status }),
    onSuccess: () => {
      invalidateUsers();
      toast.success('đã cập nhật trạng thái');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div
          className="reveal"
          style={{ '--reveal-delay': '0ms' } as CSSProperties}
        >
          <p className="eyebrow">quản trị</p>
          <h1 className="display mt-6">
            người dùng <em>hệ thống</em>
          </h1>
          <p className="lede mt-6">
            quản lý tài khoản, phân vai trò và khóa/mở khóa người dùng.
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="reveal"
          style={{ '--reveal-delay': '120ms' } as CSSProperties}
        >
          <Plus size={16} aria-hidden />
          thêm người dùng
        </Button>
      </div>

      <div className="card-hairline mt-12 overflow-x-auto">
        {usersQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">đang tải danh sách…</p>
        ) : (
          <table className="tbl min-w-[42rem]">
            <thead>
              <tr>
                <th>tên</th>
                <th>email</th>
                <th>số điện thoại</th>
                <th>vai trò</th>
                <th>trạng thái</th>
                <th>tham gia</th>
                <th aria-label="thao tác" />
              </tr>
            </thead>
            <tbody>
              {usersQuery.data?.map((user) => (
                <tr key={user.id}>
                  <td className="font-display text-lg">{user.name}</td>
                  <td className="text-sm text-ink-soft">{user.email}</td>
                  <td className="text-sm">{user.phoneNumber}</td>
                  <td className="text-sm">{user.role?.name ?? '—'}</td>
                  <td>
                    <span
                      className={clsx(
                        'badge',
                        user.status === 'ACTIVE'
                          ? 'badge--active'
                          : 'badge--blocked',
                      )}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="text-sm text-ink-soft">
                    {new Date(user.createdAt).toLocaleDateString('vi-VN')}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => setEditing(user)}
                      >
                        <Pencil size={14} aria-hidden />
                        sửa
                      </button>
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() =>
                          statusMutation.mutate({
                            id: user.id,
                            status:
                              user.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE',
                          })
                        }
                      >
                        {user.status === 'ACTIVE' ? 'khóa' : 'mở khóa'}
                      </button>
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => setDeleting(user)}
                      >
                        <Trash2 size={14} aria-hidden />
                        xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!usersQuery.data?.length && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-ink-soft"
                  >
                    chưa có người dùng nào
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {createOpen && (
        <CreateUserDialog
          roles={rolesQuery.data}
          onClose={() => setCreateOpen(false)}
          onDone={() => setCreateOpen(false)}
        />
      )}

      {editing && (
        <EditUserDialog
          user={editing}
          roles={rolesQuery.data}
          onClose={() => setEditing(null)}
          onDone={() => setEditing(null)}
        />
      )}

      {deleting && (
        <Dialog
          open
          title="xóa người dùng"
          onClose={() => setDeleting(null)}
        >
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            bạn chắc chắn muốn xóa tài khoản{' '}
            <span className="font-semibold text-ink">{deleting.name}</span>?
            thao tác này không thể hoàn tác.
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setDeleting(null)}>
              hủy
            </Button>
            <Button
              wide
              loading={removeMutation.isPending}
              onClick={() => removeMutation.mutate(deleting.id)}
            >
              xóa
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

interface UserDialogProps {
  roles?: Role[];
  onClose: () => void;
  onDone: () => void;
}

function CreateUserDialog({ roles, onClose, onDone }: UserDialogProps) {
  const queryClient = useQueryClient();
  const createMutation = useMutation({
    mutationFn: (body: UserControllerCreateBody) => userControllerCreate(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/users'] });
      onDone();
      toast.success('đã tạo người dùng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { status: 'ACTIVE' },
  });

  return (
    <Dialog open title="thêm người dùng" onClose={onClose}>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={handleSubmit((values) =>
          createMutation.mutateAsync(values),
        )}
        noValidate
      >
        <Field
          label="email"
          type="email"
          autoComplete="off"
          placeholder="ban@mail.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="tên"
          autoComplete="off"
          placeholder="nguyễn văn a"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="số điện thoại"
          type="tel"
          autoComplete="off"
          placeholder="0912 345 678"
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <Field
          label="mật khẩu"
          type="password"
          autoComplete="new-password"
          placeholder="••••••"
          error={errors.password?.message}
          {...register('password')}
        />
        <SelectField
          label="vai trò"
          error={errors.roleId?.message}
          {...register('roleId')}
        >
          <option value="">chọn vai trò</option>
          {roles?.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="trạng thái" {...register('status')}>
          <option value="ACTIVE">active</option>
          <option value="BLOCKED">blocked</option>
        </SelectField>
        <Button type="submit" wide loading={isSubmitting}>
          tạo người dùng
        </Button>
      </form>
    </Dialog>
  );
}

interface EditUserDialogProps extends UserDialogProps {
  user: User;
}

function EditUserDialog({ user, roles, onClose, onDone }: EditUserDialogProps) {
  const queryClient = useQueryClient();
  const updateMutation = useMutation({
    mutationFn: (body: UserControllerUpdateBody) =>
      userControllerUpdate(user.id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/users'] });
      onDone();
      toast.success('đã cập nhật người dùng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EditForm>({
    resolver: zodResolver(editSchema),
    values: {
      name: user.name,
      phoneNumber: user.phoneNumber,
      roleId: user.roleId,
      status: user.status,
    },
  });

  return (
    <Dialog open title="cập nhật người dùng" onClose={onClose}>
      <p className="mt-4 text-sm text-ink-soft">{user.email}</p>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={handleSubmit((values) => updateMutation.mutateAsync(values))}
        noValidate
      >
        <Field
          label="tên"
          autoComplete="off"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="số điện thoại"
          type="tel"
          autoComplete="off"
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <SelectField
          label="vai trò"
          error={errors.roleId?.message}
          {...register('roleId')}
        >
          {roles?.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="trạng thái" {...register('status')}>
          <option value="ACTIVE">active</option>
          <option value="BLOCKED">blocked</option>
        </SelectField>
        <Button type="submit" wide loading={isSubmitting}>
          lưu thay đổi
        </Button>
      </form>
    </Dialog>
  );
}
