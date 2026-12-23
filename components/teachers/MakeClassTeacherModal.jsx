'use client';

import { useEffect, useState } from 'react';
import { FiLayers, FiGrid } from 'react-icons/fi';
import Modal from '@/components/Modal';
import Dropdown from '@/components/Dropdown';
import Button from '@/components/Button';
import { getActiveSessionClasses, assignSectionTeacher, assignClassTeacher } from '@/lib/api';

// "Make Class Teacher" from the Teachers list: pick the class (and section) this teacher becomes class
// teacher of. This is the homeroom role set under Classes & Sections, not a teaching assignment (that
// is "Assign Teaching Class"). Mount it only while open.
export default function MakeClassTeacherModal({ onClose, teacher, onSuccess }) {
  const [classes, setClasses] = useState(null); // null = still loading
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getActiveSessionClasses()
      .then((data) => !cancelled && setClasses(data.classes.filter((c) => c.status === 'Active')))
      .catch((err) => {
        if (cancelled) return;
        setClasses([]);
        setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedClass = classes?.find((c) => c.id === classId);
  const namedSections = selectedClass ? selectedClass.sections.filter((s) => s.name) : [];

  const classOptions = (classes || []).map((c) => ({ value: c.id, label: c.name }));
  const sectionOptions = namedSections.map((s) => ({
    value: s.id,
    label: s.classTeacherName ? `Section ${s.name} (now: ${s.classTeacherName})` : `Section ${s.name}`,
  }));

  const handleClassChange = (id) => {
    setClassId(id);
    const named = (classes?.find((c) => c.id === id)?.sections || []).filter((s) => s.name);
    setSectionId(named.length === 1 ? named[0].id : '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!classId) return setError('Please select a class.');
    if (namedSections.length > 0 && !sectionId) return setError('Please select a section.');
    setIsSaving(true);
    try {
      if (namedSections.length > 0) await assignSectionTeacher(classId, sectionId, teacher.id);
      else await assignClassTeacher(classId, teacher.id);
      onSuccess?.(`${teacher.firstName} ${teacher.lastName} is now the class teacher of ${selectedClass.name}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      title="Make Class Teacher"
      description={`Choose the class ${teacher.firstName} ${teacher.lastName} will be class teacher of.`}
      isOpen
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <p className="text-sm text-red-500 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</p>}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Class</label>
          <Dropdown
            placeholder={classes === null ? 'Loading classes...' : 'Select class'}
            icon={<FiLayers className="w-4 h-4" />}
            options={classOptions}
            value={classId}
            onChange={handleClassChange}
            searchable
          />
        </div>

        {namedSections.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Section</label>
            <Dropdown
              placeholder="Select section"
              icon={<FiGrid className="w-4 h-4" />}
              options={sectionOptions}
              value={sectionId}
              onChange={setSectionId}
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
          <div className="w-full sm:w-auto">
            <Button label="Cancel" type="button" variant="secondary" onClick={onClose} fullWidth />
          </div>
          <Button type="submit" label={isSaving ? 'Saving...' : 'Make Class Teacher'} disabled={isSaving || classes === null} fullWidth={false} />
        </div>
      </form>
    </Modal>
  );
}
