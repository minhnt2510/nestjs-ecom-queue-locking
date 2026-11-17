import { useMemo, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  userControllerCreate,
  userControllerRemove,
  userControllerUpdate,
  useUserControllerFindAll,
} from '../../../api/hooks';
import { useRoleControllerFindAll } from '../../../api/hooks';
import type {
  RoleControllerFindAll200Item,
  UserControllerCreateBody,
  UserControllerFindAll200Item,
  UserControllerUpdateBody,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { SelectField } from '../../../shared/ui/SelectField';
import { Dialog } from '../../../shared/ui/Dialog';

type User = UserControllerFindAll200Item;
type Role = RoleControllerFindAll200Item;

const createSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  name: z.string().min(1, 'Vui lòng nhập tên'),
  phoneNumber: z.string().min(1, 'Vui lòng nhập số điện thoại'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  roleId: z.coerce.number().int().positive('Vui lòng chọn vai trò'),
  status: z.enum(['ACTIVE', 'BLOCKED']),
});

type CreateForm = z.infer<typeof createSchema>;

const editSchema = z.object({
  name: z.string().min(1, 'Vui lòng nhập tên'),
  phoneNumber: z.string().min(1, 'Vui lòng nhập số điện thoại'),
  roleId: z.coerce.number().int().positive('Vui lòng chọn vai trò'),
  status: z.enum(['ACTIVE', 'BLOCKED']),
});

type EditForm = z.infer<typeof editSchema>;

export function UsersPage() {
  const [params] = useSearchParams();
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
  const [keyword, setKeyword] = useState(params.get('q') ?? '');
  const [roleFilter, setRoleFilter] = useState('');

  const filteredUsers = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return (usersQuery.data ?? []).filter((user) => {
      if (roleFilter && user.roleId !== Number(roleFilter)) return false;
      if (!kw) return true;
      return (
        String(user.id).includes(kw) ||
        user.name.toLowerCase().includes(kw) ||
        user.email.toLowerCase().includes(kw) ||
        user.phoneNumber.includes(kw)
      );
    });
  }, [usersQuery.data, keyword, roleFilter]);

  const invalidateUsers = () =>
    queryClient.invalidateQueries({ queryKey: ['/users'] });

  const removeMutation = useMutation({
    mutationFn: (id: number) => userControllerRemove(id),
    onSuccess: () => {
      invalidateUsers();
      setDeleting(null);
      toast.success('Đã xóa người dùng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'ACTIVE' | 'BLOCKED' }) =>
      userControllerUpdate(id, { status }),
    onSuccess: () => {
      invalidateUsers();
      toast.success('Đã cập nhật trạng thái');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="reveal"
          style={{ '--reveal-delay': '0ms' } as CSSProperties}
        >
          <h1 className="page-title">Người dùng</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Quản lý tài khoản, phân vai trò và khóa/mở khóa người dùng.
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="reveal"
          style={{ '--reveal-delay': '120ms' } as CSSProperties}
        >
          <Plus size={16} aria-hidden />
          Thêm người dùng
        </Button>
      </div>

      <div className="card-hairline mt-4">
        {/* toolbar: tìm kiếm + lọc */}
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
              aria-hidden
            />
            <input
              className="input pl-9"
              placeholder="Tìm tên, email, số điện thoại..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              aria-label="Tìm kiếm người dùng"
            />
          </div>
          <SelectField
            label=""
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-44"
            aria-label="Lọc theo vai trò"
          >
            <option value="">Tất cả vai trò</option>
            {rolesQuery.data?.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </SelectField>
          <span className="ml-auto text-xs text-ink-soft">
            {filteredUsers.length}/{usersQuery.data?.length ?? 0} người dùng
          </span>
        </div>

        <div className="overflow-x-auto">
        {usersQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải danh sách…</p>
        ) : (
          <table className="tbl min-w-[42rem]">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Email</th>
                <th>Số điện thoại</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Tham gia</th>
                <th aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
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
                        Sửa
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
                        {user.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                      </button>
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => setDeleting(user)}
                      >
                        <Trash2 size={14} aria-hidden />
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filteredUsers.length && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-ink-soft"
                  >
                    {keyword || roleFilter
                      ? 'Không tìm thấy người dùng phù hợp'
                      : 'Chưa có người dùng nào'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        </div>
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
          title="Xóa người dùng"
          onClose={() => setDeleting(null)}
        >
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Bạn chắc chắn muốn xóa tài khoản{' '}
            <span className="font-semibold text-ink">{deleting.name}</span>?
            Thao tác này không thể hoàn tác.
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setDeleting(null)}>
              Hủy
            </Button>
            <Button
              wide
              loading={removeMutation.isPending}
              onClick={() => removeMutation.mutate(deleting.id)}
            >
              Xóa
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
      toast.success('Đã tạo người dùng');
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
    <Dialog open title="Thêm người dùng" onClose={onClose}>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={handleSubmit((values) =>
          createMutation.mutateAsync(values),
        )}
        noValidate
      >
        <Field
          label="Email"
          type="email"
          autoComplete="off"
          placeholder="ban@mail.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Tên"
          autoComplete="off"
          placeholder="nguyễn văn a"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="Số điện thoại"
          type="tel"
          autoComplete="off"
          placeholder="0912 345 678"
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <Field
          label="Mật khẩu"
          type="password"
          autoComplete="new-password"
          placeholder="••••••"
          error={errors.password?.message}
          {...register('password')}
        />
        <SelectField
          label="Vai trò"
          error={errors.roleId?.message}
          {...register('roleId')}
        >
          <option value="">Chọn vai trò</option>
          {roles?.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Trạng thái" {...register('status')}>
          <option value="ACTIVE">Active</option>
          <option value="BLOCKED">Blocked</option>
        </SelectField>
        <Button type="submit" wide loading={isSubmitting}>
          Tạo người dùng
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
      toast.success('Đã cập nhật người dùng');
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
    <Dialog open title="Cập nhật người dùng" onClose={onClose}>
      <p className="mt-4 text-sm text-ink-soft">{user.email}</p>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={handleSubmit((values) => updateMutation.mutateAsync(values))}
        noValidate
      >
        <Field
          label="Tên"
          autoComplete="off"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="Số điện thoại"
          type="tel"
          autoComplete="off"
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <SelectField
          label="Vai trò"
          error={errors.roleId?.message}
          {...register('roleId')}
        >
          {roles?.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Trạng thái" {...register('status')}>
          <option value="ACTIVE">Active</option>
          <option value="BLOCKED">Blocked</option>
        </SelectField>
        <Button type="submit" wide loading={isSubmitting}>
          Lưu thay đổi
        </Button>
      </form>
    </Dialog>
  );
}
