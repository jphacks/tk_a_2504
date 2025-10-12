import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';

interface ProfileEditProps {
  onBack: () => void;
}

export function ProfileEdit({ onBack }: ProfileEditProps) {
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [ageBand, setAgeBand] = useState<'teens' | '20s' | '30s' | '40s' | '50s' | '60s+' | ''>('');

  const handleSave = () => {
    const payload = {
      displayName,
      bio,
      gender: gender || null,
      age_band: ageBand || null,
    };
    console.log('ProfileEdit save payload (dummy):', payload);
    alert(`ダミー保存しました\n性別: ${gender || '未選択'}\n年代: ${ageBand || '未選択'}`);
    onBack();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button onClick={onBack} className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6">
        <ArrowLeft className="w-5 h-5" />
        戻る
      </button>

      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
        <h1 className="text-2xl font-bold mb-4">プロフィールを変更</h1>

  <p className="text-sm text-gray-600 mb-6">ここでプロフィールを編集できます。</p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-700">表示名</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full px-3 py-2 border rounded"
              placeholder="表示名"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-700">自己紹介</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full px-3 py-2 border rounded"
              rows={4}
              placeholder="自己紹介"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-700">性別</label>
            <div className="mt-1 flex gap-3">
              <label className={`px-3 py-2 border rounded ${gender==='male'?'bg-gray-100':''}`}>
                <input type="radio" name="gender" value="male" checked={gender==='male'} onChange={() => setGender('male')} /> 男性
              </label>
              <label className={`px-3 py-2 border rounded ${gender==='female'?'bg-gray-100':''}`}>
                <input type="radio" name="gender" value="female" checked={gender==='female'} onChange={() => setGender('female')} /> 女性
              </label>
              <label className={`px-3 py-2 border rounded ${gender==='other'?'bg-gray-100':''}`}>
                <input type="radio" name="gender" value="other" checked={gender==='other'} onChange={() => setGender('other')} /> その他
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-700">年代</label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              <button type="button" className={`px-3 py-2 border rounded ${ageBand==='teens'?'bg-gray-100':''}`} onClick={() => setAgeBand('teens')}>10代</button>
              <button type="button" className={`px-3 py-2 border rounded ${ageBand==='20s'?'bg-gray-100':''}`} onClick={() => setAgeBand('20s')}>20代</button>
              <button type="button" className={`px-3 py-2 border rounded ${ageBand==='30s'?'bg-gray-100':''}`} onClick={() => setAgeBand('30s')}>30代</button>
              <button type="button" className={`px-3 py-2 border rounded ${ageBand==='40s'?'bg-gray-100':''}`} onClick={() => setAgeBand('40s')}>40代</button>
              <button type="button" className={`px-3 py-2 border rounded ${ageBand==='50s'?'bg-gray-100':''}`} onClick={() => setAgeBand('50s')}>50代</button>
              <button type="button" className={`px-3 py-2 border rounded ${ageBand==='60s+'?'bg-gray-100':''}`} onClick={() => setAgeBand('60s+')}>60代以上</button>
            </div>
          </div>

          <div className="flex gap-3">
            <button className="px-4 py-2 bg-gray-100 rounded" onClick={onBack}>キャンセル</button>
            <button className="px-4 py-2 bg-amber-500 text-white rounded" onClick={handleSave}>保存</button>
          </div>
        </div>
      </div>
    </div>
  );
}
