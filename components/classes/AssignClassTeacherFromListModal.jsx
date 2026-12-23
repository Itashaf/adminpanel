'use client';

import { useMemo, useState } from 'react';
import { FiUser, FiLayers } from 'react-icons/fi';
import Modal from '@/components/Modal';
import Dropdown from '@/components/Dropdown';
import Button from '@/components/Button';
import { assignSectionTeacher, assignClassTeacher } from '@/lib/api';

// "Assign Class Teacher" straight from the Classes list, without opening the class first. A class
// with sections asks which section (the class teacher is held per section, see SectionCard.jsx); a
// class with no sections (Nursery/Playway) assigns on the class itself, like ClassTeacherCard.jsx.
// Mount it only while open, so the form always starts from the class's current teacher.
export default function AssignClassTeacherFromListModal({ onClose, cls, teacherOptions, onSuccess }) {
  const namedSections = useMemo(() => cls.sections.filter((s) => s.name), [cls.sections]);
  const hiddenSection = cls.sections.find((s) => !s.name);
  const startSection = namedSections.length === 1 ? namedSections[0] : null;

  const [sectionId, setSectionId] = useState(startSection?.id || '');
  const [teacherId, setTeacherId] = useState(startSection ? startSection.classTeacherId || '' : hiddenSection?.classTeacherId || '');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const sectionOptions = namedSections.map((s) => ({
    value: s.id,
    label: s.classTeacherName ? `Section ${s.name} (now: ${s.classTeacherName})` : `Section ${s.name}`,
  }));

  const handleSectionChange = (id) => {
    setSectionId(id);
    setTeacherId(namedSections.find((s) => s.id === id)?.classTeacherId || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (namedSections.length > 0 && !sectionId) {
      setError('Please select a section.');
      return;
    }
    if (!teacherId) {
      setError('Please select a teacher.');
      return;
    }
    setIsSaving(true);
    try {
      if (namedSections.length > 0) await assignSectionTeacher(cls.id, sectionId, teacherId);
      else await assignClassTeacher(cls.id, teacherId);
      onSuccess?.('Class teacher assigned successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal title="Assign Class Teacher" description={`Choose the class teacher for ${cls.name}.`} isOpen onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <p className="text-sm text-red-500 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</p>}

        {namedSections.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Section</label>
            <Dropdown
              placeholder="Select section"
              icon={<FiLayers className="w-4 h-4" />}
              options={sectionOptions}
              value={sectionId}
              onChange={handleSectionChange}
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Class Teacher</label>
          <Dropdown
            placeholder="Select teacher"
            icon={<FiUser className="w-4 h-4" />}
            options={teacherOptions}
            value={teacherId}
            onChange={setTeacherId}
            searchable
          />
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
          <div className="w-full sm:w-auto">
            <Button label="Cancel" type="button" variant="secondary" onClick={onClose} fullWidth />
          </div>
          <Button type="submit" label={isSaving ? 'Assigning...' : 'Assign'} disabled={isSaving} fullWidth={false} />
        </div>
      </form>
    </Modal>
  );
}
