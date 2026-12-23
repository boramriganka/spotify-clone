import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { hush } from '../../store/slices/uiSlice';
import './Toast.scss';

const Toast: React.FC = () => {
  const toast = useSelector((state: RootState) => state.ui.toast);
  const dispatch = useDispatch();
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => dispatch(hush()), 2600);
    return () => window.clearTimeout(timer);
  }, [toast, dispatch]);
  return <div className="toast" role="status">{toast && <p key={toast.n}>{toast.text}</p>}</div>;
};

export default Toast;
