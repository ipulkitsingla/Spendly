import { Fingerprint } from 'lucide-react';

export default function BiometricOverlay() {
  return (
    <div className="biometric-overlay" role="status">
      <div className="bio-content">
        <div className="bio-ring">
          <Fingerprint size={58} />
        </div>
        <p className="bio-status">Confirm your identity on this device</p>
      </div>
    </div>
  );
}
