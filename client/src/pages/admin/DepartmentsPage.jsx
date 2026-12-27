import DepartmentsSection from '../../components/admin/DepartmentsSection.jsx';
import OfficersSection from '../../components/admin/OfficersSection.jsx';

export default function DepartmentsPage() {
  return (
    <div className="space-y-14">
      <DepartmentsSection />
      <OfficersSection />
    </div>
  );
}
