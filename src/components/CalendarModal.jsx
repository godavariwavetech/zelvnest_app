import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const TEAL = '#1C9BB8';
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const pad = n => (n < 10 ? `0${n}` : `${n}`);

// Format a Date -> "YYYY-MM-DD" (MySQL DATE format).
export function formatDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Parse "YYYY-MM-DD", "DD/MM/YYYY" (or any Date-parseable string) -> Date, or
// null. Explicit patterns are built in local time to avoid timezone shifts.
export function parseDate(str) {
  if (!str) return null;
  const s = String(str).trim();

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return isNaN(d.getTime()) ? null : d;
  }

  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Dependency-free calendar date picker in a modal.
 *
 * @param {object}   props
 * @param {boolean}  props.visible
 * @param {string}   [props.value]    Current value as "DD/MM/YYYY".
 * @param {function} props.onSelect   Called with the picked "DD/MM/YYYY" string.
 * @param {function} props.onClose
 * @param {boolean}  [props.maxToday] Disable future dates (good for DOB). Default true.
 */
const CalendarModal = ({ visible, value, onSelect, onClose, maxToday = true }) => {
  const today = new Date();
  const [view, setView] = useState({ year: 2000, month: 0 });
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!visible) return;
    const init = parseDate(value) || new Date(2000, 0, 1);
    setView({ year: init.getFullYear(), month: init.getMonth() });
    setSelected(parseDate(value));
  }, [visible, value]);

  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const firstWeekday = new Date(view.year, view.month, 1).getDay();

  const changeMonth = delta => {
    let m = view.month + delta;
    let y = view.year;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setView({ year: y, month: m });
  };
  const changeYear = delta => setView(v => ({ ...v, year: v.year + delta }));

  const isFuture = day => {
    if (!maxToday) return false;
    return new Date(view.year, view.month, day) > today;
  };

  const pick = day => {
    if (isFuture(day)) return;
    onSelect(formatDate(new Date(view.year, view.month, day)));
    onClose();
  };

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity style={styles.card} activeOpacity={1}>
          {/* Month / year navigation */}
          <View style={styles.nav}>
            <TouchableOpacity style={styles.navBtn} onPress={() => changeYear(-1)}>
              <Text style={styles.navTxt}>«</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navBtn} onPress={() => changeMonth(-1)}>
              <Text style={styles.navTxt}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>{MONTHS[view.month]} {view.year}</Text>
            <TouchableOpacity style={styles.navBtn} onPress={() => changeMonth(1)}>
              <Text style={styles.navTxt}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navBtn} onPress={() => changeYear(1)}>
              <Text style={styles.navTxt}>»</Text>
            </TouchableOpacity>
          </View>

          {/* Weekday headers */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, i) => (
              <Text key={i} style={styles.weekday}>{w}</Text>
            ))}
          </View>

          {/* Day grid */}
          <View style={styles.grid}>
            {cells.map((day, idx) => {
              if (day === null) return <View key={idx} style={styles.cell} />;
              const isSel =
                selected &&
                selected.getDate() === day &&
                selected.getMonth() === view.month &&
                selected.getFullYear() === view.year;
              const disabled = isFuture(day);
              return (
                <TouchableOpacity
                  key={idx}
                  style={styles.cell}
                  activeOpacity={disabled ? 1 : 0.6}
                  disabled={disabled}
                  onPress={() => pick(day)}
                >
                  <View style={[styles.dayWrap, isSel && styles.daySelected]}>
                    <Text
                      style={[
                        styles.dayTxt,
                        isSel && styles.dayTxtSel,
                        disabled && styles.dayDisabled,
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

export default CalendarModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp('6%'),
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: wp('4%'),
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('1.5%'),
  },
  navBtn: {
    width: wp('9%'),
    height: wp('9%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTxt: {
    fontSize: wp('6%'),
    color: TEAL,
    fontWeight: '700',
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: wp('4.2%'),
    fontWeight: '700',
    color: '#15323B',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: hp('0.5%'),
  },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: wp('3.2%'),
    fontWeight: '600',
    color: '#9AA0A6',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayWrap: {
    width: wp('8.5%'),
    height: wp('8.5%'),
    borderRadius: wp('4.25%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: TEAL,
  },
  dayTxt: {
    fontSize: wp('3.8%'),
    color: '#2A2F33',
  },
  dayTxtSel: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dayDisabled: {
    color: '#CDD5D9',
  },
});
