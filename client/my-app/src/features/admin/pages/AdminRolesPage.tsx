import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { Pencil, Plus, Shield, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  roleControllerCreate,
  roleControllerRemove,
  roleControllerUpdate,
  useRoleControllerFindAll,
  useRoleControllerFindById,
  usePermissionControllerFindAll,
  roleControllerAssignPermissions,
  roleControllerRemovePermission,
} from '../../../api/hooks';
import type { RoleControllerFindAll200Item } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { Dialog } from '../../../shared/ui/Dialog';

type Role = RoleControllerFindAll200Item;

const roleSchema = z.object({
  name: z.string().min(1, 'Vui lòng nhập tên vai trò'),
  description: z.string().optional(),
});
type RoleForm = z.infer<typeof roleSchema>;

export function AdminRolesPage() {
  const queryClient = useQueryClient();
  const { data: roles, isPending } = useRoleControllerFindAll({
    query: { select: (res) => res.data },
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [managingPermissions, setManagingPermissions] = useState<Role | null>(null);

  const invalidateRoles = () =>
    queryClient.invalidateQueries({ queryKey: ['/roles'] });

  const removeMutation = useMutation({
    mutationFn: (id: number) => roleControllerRemove(id),
    onSuccess: () => {
      invalidateRoles();
      setDeleting(null);
      toast.success('Đã xóa vai trò');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink">Vai trò & Quyền</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Quản lý vai trò và phân quyền hệ thống
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} aria-hidden />
          Thêm vai trò
        </Button>
      </div>

      <div className="card-hairline overflow-hidden">
        {isPending ? (
          <p className="p-8 text-sm text-ink-soft">Đang tải danh sách…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl min-w-[40rem]">
              <thead>
                <tr>
                  <th>Vai trò</th>
                  <th>Mô tả</th>
                  <th>Trạng thái</th>
                  <th aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody>
                {roles?.map((role) => (
                  <tr key={role.id}>
                    <td className="font-semibold text-ink">{role.name}</td>
                    <td className="text-sm text-ink-soft">
                      {role.description || '—'}
                    </td>
                    <td>
                      <span
                        className={clsx(
                          'badge',
                          role.isActive ? 'badge--active' : 'badge--blocked',
                        )}
                      >
                        {role.isActive ? 'Hoạt động' : 'Tạm khóa'}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => setManagingPermissions(role)}
                        >
                          <Shield size={14} aria-hidden />
                          Quyền
                        </button>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => setEditing(role)}
                        >
                          <Pencil size={14} aria-hidden />
                          Sửa
                        </button>
                        <button
                          className="btn btn--ghost btn--sm text-error"
                          onClick={() => setDeleting(role)}
                        >
                          <Trash2 size={14} aria-hidden />
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!roles?.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 text-center text-sm text-ink-soft"
                    >
                      Chưa có vai trò nào
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {createOpen && (
        <CreateRoleDialog
          onClose={() => setCreateOpen(false)}
          onDone={() => setCreateOpen(false)}
        />
      )}

      {editing && (
        <EditRoleDialog
          role={editing}
          onClose={() => setEditing(null)}
          onDone={() => setEditing(null)}
        />
      )}

      {deleting && (
        <Dialog
          open
          title="Xóa vai trò"
          onClose={() => setDeleting(null)}
        >
          <p className="mt-4 text-sm text-ink-soft">
            Bạn chắc chắn muốn xóa vai trò <span className="font-semibold text-ink">{deleting.name}</span>?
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

      {managingPermissions && (
        <PermissionsDialog
          role={managingPermissions}
          onClose={() => setManagingPermissions(null)}
        />
      )}
    </div>
  );
}

function CreateRoleDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (body: RoleForm) => roleControllerCreate(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/roles'] });
      toast.success('Đã tạo vai trò');
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RoleForm>({
    resolver: zodResolver(roleSchema),
  });

  return (
    <Dialog open title="Thêm vai trò" onClose={onClose}>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={handleSubmit((values) => mutation.mutateAsync(values))}
      >
        <Field
          label="Tên vai trò"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="Mô tả"
          error={errors.description?.message}
          {...register('description')}
        />
        <Button type="submit" wide loading={isSubmitting}>
          Tạo vai trò
        </Button>
      </form>
    </Dialog>
  );
}

function EditRoleDialog({
  role,
  onClose,
  onDone,
}: {
  role: Role;
  onClose: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (body: RoleForm) => roleControllerUpdate(role.id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/roles'] });
      toast.success('Đã cập nhật vai trò');
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RoleForm>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: role.name, description: role.description || '' },
  });

  return (
    <Dialog open title="Cập nhật vai trò" onClose={onClose}>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={handleSubmit((values) => mutation.mutateAsync(values))}
      >
        <Field
          label="Tên vai trò"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="Mô tả"
          error={errors.description?.message}
          {...register('description')}
        />
        <Button type="submit" wide loading={isSubmitting}>
          Lưu thay đổi
        </Button>
      </form>
    </Dialog>
  );
}

function PermissionsDialog({ role, onClose }: { role: Role; onClose: () => void }) {
  const queryClient = useQueryClient();

  const { data: detailData, isPending: loadingRole } = useRoleControllerFindById(role.id, {
    query: { select: (res) => res.data },
  });

  const { data: permsData, isPending: loadingPerms } = usePermissionControllerFindAll({
    query: { select: (res) => res.data },
  });

  const assignMutation = useMutation({
    mutationFn: (permissionIds: number[]) =>
      roleControllerAssignPermissions(role.id, { permissionIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['GET', `/roles/${role.id}`],
      });
      toast.success('Đã gán quyền');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (permissionId: number) =>
      roleControllerRemovePermission(role.id, permissionId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['GET', `/roles/${role.id}`],
      });
      toast.success('Đã gỡ quyền');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (loadingRole || loadingPerms) {
    return (
      <Dialog open title={`Phân quyền: ${role.name}`} onClose={onClose}>
        <p className="mt-4 text-sm text-ink-soft">Đang tải dữ liệu…</p>
      </Dialog>
    );
  }

  const rolePerms = detailData?.permissions || [];
  const allPerms = (permsData as any as {id: number, name: string}[]) || [];

  const rolePermIdSet = new Set(rolePerms.map((p: any) => p.id));
  const availablePerms = allPerms.filter((p: any) => !rolePermIdSet.has(p.id));

  return (
    <Dialog open title={`Phân quyền: ${role.name}`} onClose={onClose}>
      <div className="mt-4 space-y-6">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">
            Quyền đã gán ({rolePerms.length})
          </h3>
          {rolePerms.length === 0 ? (
            <p className="text-xs text-ink-soft">Vai trò này chưa có quyền nào.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {rolePerms.map((p: any) => (
                <div
                  key={p.id}
                  className="flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent"
                >
                  {p.name}
                  <button
                    type="button"
                    className="hover:text-error"
                    onClick={() => removeMutation.mutate(p.id)}
                    disabled={removeMutation.isPending}
                    title="Gỡ quyền"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">Thêm quyền</h3>
          {availablePerms.length === 0 ? (
            <p className="text-xs text-ink-soft">Đã gán tất cả quyền.</p>
          ) : (
            <div className="max-h-[200px] overflow-y-auto rounded-md border border-line p-2">
              <div className="flex flex-wrap gap-2">
                {availablePerms.map((p: any) => (
                  <button
                    key={p.id}
                    onClick={() => assignMutation.mutate([p.id])}
                    disabled={assignMutation.isPending}
                    className="rounded-full border border-line-strong px-2.5 py-1 text-xs text-ink-soft transition-colors hover:border-accent hover:text-accent"
                  >
                    + {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
