import AdminLayout from '../../components/admin/AdminLayout'
import NotificationManagementPanel from '../../components/common/NotificationManagementPanel'

function AdminNotificationsPage() {
  return (
    <AdminLayout title="Quản lý thông báo">
      <NotificationManagementPanel />
    </AdminLayout>
  )
}

export default AdminNotificationsPage
