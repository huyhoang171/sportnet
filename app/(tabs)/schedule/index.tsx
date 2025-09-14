import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import matchDetailData from '../../../data/matchDetailData.json';
import scheduleData from '../../../data/scheduleData.json';

const { DATES, MATCHES } = scheduleData;

const SANS_SERIF = Platform.OS === "ios" ? "Inter" : "Roboto";

// Helper: normalize strings for case- and accent-insensitive matching
const norm = (v?: string) =>
  (v || "")
    .toLowerCase()
    .normalize("NFD")
    // strip Vietnamese/Unicode diacritics
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

// Determine sport/scope for a group and build display label.
// Data now stores `sport` on each match and `type` on the group is the scope
// ("Trong nước" or "Quốc tế"). Derive sport from the first match as a fallback.
const isScopeType = (t?: string) => t === "Trong nước" || t === "Quốc tế";
const getSportAndScope = (group: any) => {
  const scope = isScopeType(group?.type) ? group.type : undefined;
  // prefer match-level sport when present
  const sportFromMatch = Array.isArray(group?.matches) && group.matches.length > 0
    ? group.matches[0]?.sport
    : undefined;
  const sport = sportFromMatch || "Khác";
  return { sport, scope: scope || "Khác" };
};
const getGroupLabel = (group: any) => {
  const { sport, scope } = getSportAndScope(group);
  return `${sport} - ${scope}`;
};

export default function ScheduleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  // Helper date utils (compute before initializing selectedDate)
  const toDate = (iso: string) => new Date(iso + "T00:00:00");
  // ✅ Lấy ngày theo múi giờ Việt Nam (UTC+7)
  const getVietnamDate = () => {
    const now = new Date();
    // Chuyển đổi sang múi giờ Việt Nam (UTC+7)
    const vietnamTime = new Date(now.getTime() + (7 * 60 * 60 * 1000)); // +7 hours
    return vietnamTime;
  };
  const yyyyMmDd = (d: Date) => {
    // Đảm bảo format theo múi giờ địa phương
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const vietnamToday = getVietnamDate();
  const todayISO = yyyyMmDd(vietnamToday);
  const tomorrowISO = (() => {
    const d = new Date(vietnamToday);
    d.setDate(d.getDate() + 1);
    return yyyyMmDd(d);
  })();
  // Dataset-aware helpers: find nearest dates from the provided DATES array so
  // presets work even when the device date isn't present in the sample data.
  const datasetDates = DATES.map((d) => d.value).sort();
  const findClosestOnOrAfter = (iso: string) => {
    return datasetDates.find((d) => d >= iso) || datasetDates[0];
  };
  const datasetToday = findClosestOnOrAfter(todayISO);
  const datasetTomorrow = findClosestOnOrAfter(tomorrowISO);
  

  const inThisWeek = (iso: string) => {
    const now = new Date();
    const day = now.getDay(); // 0 Sun - 6 Sat
    const diffToMon = (day + 6) % 7; // days since Monday
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() - diffToMon);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const dt = toDate(iso);
    return dt >= monday && dt <= sunday;
  };

  // initialize selectedDate to the dataset date closest on/after device today
  const [selectedDate, setSelectedDate] = useState(findClosestOnOrAfter(todayISO));
  const [showFilter, setShowFilter] = useState(false);
  // Advanced filter states
  const [timePreset, setTimePreset] = useState<"none" | "today" | "tomorrow" | "week" | "custom">("none");
  
  // ✅ Tính toán các ngày trong tuần hiện tại - chỉ tuần này thôi
  const weekDates = useMemo(() => {
    // Hôm nay là thứ 7 ngày 13/09/2025, tuần này bao gồm:
    // - Thứ 2: 9/09 (không có trong dataset)
    // - Thứ 3: 10/09 ✓
    // - Thứ 4: 11/09 ✓  
    // - Thứ 5: 12/09 ✓
    // - Thứ 6: 13/09 ✓ (hôm nay)
    // - Chủ nhật: 14/09 ✓
    // Ngày 15/09 đã là thứ 2 tuần sau rồi!
    
    const currentWeekDates = [
      "2025-09-10", // Thứ ba 10/09
      "2025-09-11", // Thứ tư 11/09  
      "2025-09-12", // Thứ năm 12/09
      "2025-09-13", // Thứ sáu 13/09 (hôm nay)
      "2025-09-14"  // Chủ nhật 14/09 ⭐ TUẦN NÀY KẾT THÚC
    ];
    
    // Chỉ trả về những ngày có trong dataset
    return currentWeekDates.filter(date => datasetDates.includes(date));
  }, [datasetDates]);
  const [selectedSport, setSelectedSport] = useState<string>("Tất cả");
  const [selectedScope, setSelectedScope] = useState<"Tất cả" | "Trong nước" | "Quốc tế">("Tất cả");
  const [leagueFilter, setLeagueFilter] = useState<string>("");
  const [regionFilter, setRegionFilter] = useState<string>("");

  // Lọc match theo ngày/phạm vi thời gian (memoized)
  const matchesInRange = useMemo(() => {
    let filteredMatches: any[] = [];
    
    switch (timePreset) {
      case "today":
        // Prefer dataset's closest date for "today" so the preset finds matches
        // in the provided schedule even if the device date isn't present.
        filteredMatches = MATCHES.filter((g) => g.date === datasetToday);
        break;
      case "tomorrow":
        filteredMatches = MATCHES.filter((g) => g.date === datasetTomorrow);
        break;
      case "week":
        // ✅ Chỉ lấy matches của những ngày trong tuần VÀ có trong dataset
        const availableWeekDates = weekDates.filter(date => datasetDates.includes(date));
        filteredMatches = MATCHES.filter((g) => availableWeekDates.includes(g.date));

        break;
      case "custom":
      case "none":
      default:
        filteredMatches = MATCHES.filter((g) => g.date === selectedDate);
        break;
    }
    
    // ✅ Sắp xếp theo ngày tăng dần (từ cũ đến mới)
    return filteredMatches.sort((a, b) => {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return 0;
    });
  }, [selectedDate, timePreset, weekDates, datasetDates, datasetToday, datasetTomorrow]);

  // Minimal local types to appease TypeScript implicit-any checks
  type MatchItem = {
    id?: string;
    league?: string;
    time?: string;
    status?: string;
    stadium?: string;
    channel?: string;
    home?: { name?: string };
    away?: { name?: string };
    score?: string;
  };

  // Lọc theo ô tìm kiếm (giải đấu, đội, sân, kênh, ...)
  const filteredData = useMemo(() => {
    const q = norm(search);
    const leagueQ = norm(leagueFilter);
    const regionQ = norm(regionFilter);

    const base = matchesInRange;
    if (!q && !leagueQ && !regionQ && selectedSport === "Tất cả" && selectedScope === "Tất cả") {
      return base;
    }

    const result = base
      .map((group) => ({
        ...group,
        matches: group.matches
          .filter((m: any) => {
            // use match-level sport when available; fallback to group label
            const sport = m?.sport || getSportAndScope(group).sport;
            const scope = isScopeType(group?.type) ? group.type : getSportAndScope(group).scope;
            if (selectedSport !== "Tất cả" && norm(sport) !== norm(selectedSport)) return false;
            if (selectedScope !== "Tất cả" && scope !== selectedScope) return false;

            const haystack = [
              group.type,
              getGroupLabel(group),
              sport,
              m.league,
              m.time,
              m.status,
              m.stadium,
              m.channel,
              m?.home?.name,
              m?.away?.name,
            ]
              .map(norm)
              .join(" ");
            const passSearch = q ? haystack.includes(q) : true;
            const passLeague = leagueQ ? norm(m.league).includes(leagueQ) : true;
            const passRegion = regionQ ? norm(m.stadium).includes(regionQ) : true;
            return passSearch && passLeague && passRegion;
          })
          // ✅ Sort matches trong group theo thời gian
          .sort((a: any, b: any) => {
            if (!a.time || !b.time) return 0;
            return a.time.localeCompare(b.time);
          }),
      }))
      .filter((g) => g.matches.length > 0);
    
    // ✅ Sắp xếp groups theo ngày (đã được sort ở matchesInRange nhưng đảm bảo thêm)
    return result.sort((a, b) => {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return 0;
    });
  }, [matchesInRange, search, leagueFilter, regionFilter, selectedSport, selectedScope]);

  // Enrich filtered groups: if a group's date is before the dataset's "today",
  // use `matchDetailData.json` for status/score/home/away/stadium/channel.
  // This makes past matches display as finished and show the stored score.
  const enrichedFilteredData = useMemo(() => {
    const details: Record<string, any> = matchDetailData as any;
    return filteredData.map((group: any) => ({
      ...group,
      matches: (group.matches || []).map((m: any) => {
        // If group's date is today or later, render as upcoming in the UI
        // (do not mutate source data). Preserve live status if present.
        if (toDate(group.date) >= toDate(datasetToday)) {
          const d = details[m.id];
          const currentStatus = (d && d.status) || m.status;
          if (currentStatus === "Đang diễn ra") {
            return { ...m, status: "Đang diễn ra" };
          }
          return { ...m, status: "Sắp diễn ra" };
        }

        // Past matches: use detail when available, otherwise mark finished.
        const d = details[m.id];
        if (d) {
          return {
            ...m,
            // prefer values from detail when present
            status: d.status || "Đã kết thúc",
            score: d.score || m.score || "VS",
            stadium: d.stadium || m.stadium,
            channel: d.channel || m.channel,
            home: d.home || m.home,
            away: d.away || m.away,
          };
        }
        // no detail found: mark finished but keep existing fields
        return { ...m, status: m.status === "Đang diễn ra" ? m.status : "Đã kết thúc" };
      }).filter(Boolean),
    }));
  }, [filteredData, datasetToday]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f7f8fc" }}>
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        style={{
          height: Platform.OS === 'android' ? 0 : 20,
          justifyContent: "center"
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <StatusBar backgroundColor="#6bbe92" barStyle="light-content" />
      </LinearGradient>

      {/* Header */}
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
          paddingHorizontal: 16,
          paddingVertical: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Logo và tên */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{
            width: 40,
            height: 40,
            borderRadius: 8,
            backgroundColor: 'white',
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 12,
          }}>
            <Image
              source={require('../../../assets/images/logo2.jpg')}
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
              }}
              resizeMode="cover"
            />
          </View>
          <Text style={{
            color: 'white',
            fontSize: 20,
            fontWeight: '700',
            letterSpacing: 1,
          }}>
            LỊCH THI ĐẤU
          </Text>
        </View>

        {/* Filter Icon */}
        <TouchableOpacity
          style={{ padding: 8 }}
          onPress={() => setShowFilter(true)}
        >
          <MaterialCommunityIcons name="filter-variant" size={28} color="white" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Search & Date tags */}
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#6bbe92" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm kiếm giải đấu, đội, cầu thủ..."
            placeholderTextColor="#999"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {DATES.map((d, idx) => {
            // ✅ Cải thiện logic highlight - đảm bảo highlight rõ ràng
            let shouldHighlight = false;
            
            if (timePreset === "week") {
              // Highlight tất cả ngày trong tuần có trong dataset
              shouldHighlight = weekDates.includes(d.value) && datasetDates.includes(d.value);
            } else if (timePreset === "today") {
              // Highlight ngày hôm nay (dataset)
              shouldHighlight = d.value === datasetToday;
            } else if (timePreset === "tomorrow") {
              // Highlight ngày mai (dataset)  
              shouldHighlight = d.value === datasetTomorrow;
            } else {
              // Custom hoặc none - highlight ngày được chọn
              shouldHighlight = selectedDate === d.value;
            }
            
            return (
              <TouchableOpacity
                key={`${d.value}-${timePreset}-${shouldHighlight}`} // Force re-render khi state thay đổi
                style={[
                  styles.dateTag,
                  shouldHighlight && styles.dateTagActive,
                ]}
                onPress={() => {
                  setSelectedDate(d.value);
                  // ✅ Reset time preset khi user chọn date cụ thể
                  setTimePreset("custom");
                }}
              >
                <Text
                  style={[
                    styles.dateTagText,
                    shouldHighlight && styles.dateTagTextActive,
                  ]}
                >
                  {d.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content */}
      <FlatList
        data={enrichedFilteredData}
        keyExtractor={(item) => item.date + item.type}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        renderItem={({ item }) => (
          <View>
            <Text style={styles.dayTitle}>
              {DATES.find((d) => d.value === item.date)?.label || item.date}
            </Text>
            <Text style={styles.typeTitle}>{getGroupLabel(item)}</Text>
            {item.matches.map((m: MatchItem, idx: number) => (
              <TouchableOpacity
                key={(m.league || '') + (m.time || '') + idx}
                style={styles.matchCard}
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: '/match/[id]', params: { id: m.id || idx.toString(), data: JSON.stringify(m) } })}
              >
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
                  <Text style={styles.leagueName}>{m.league}</Text>
                  <View style={styles.dot} />
                  <Text style={styles.matchTime}>{m.time}</Text>
                  <View style={{ flex: 1 }} />
                  <Text style={[
                    styles.status,
                    m.status === "Đang diễn ra"
                      ? styles.statusLive
                      : m.status === "Sắp diễn ra"
                        ? styles.statusUpcoming
                        : styles.statusFinished,
                  ]}>
                    {m.status}
                  </Text>
                </View>
                <View style={styles.teamsRow}>
                  <View style={[styles.teamInfo, { flex: 1 }]}
                  >
                    <View style={styles.teamLogo}>
                      <Ionicons name="football" size={20} color="#6bbe92" />
                    </View>
                    <Text style={styles.teamName} numberOfLines={1} ellipsizeMode="tail">{m.home?.name || ''}</Text>
                  </View>
                  <Text style={styles.score}>{m.status === "Sắp diễn ra" ? "VS" : (m.score || "VS")}</Text>
                  <View style={[styles.teamInfo, { flex: 1, alignItems: 'flex-end' }]}
                  >
                    <View style={styles.teamLogo}>
                      <Ionicons name="football" size={20} color="#7ed08f" />
                    </View>

                    <Text style={[styles.teamName, { textAlign: 'right', marginBottom: 5 }]} numberOfLines={1} ellipsizeMode="tail">{m.away?.name || ''}</Text>

                  </View>
                </View>
                <View style={styles.matchMeta}>
                  <Text style={styles.stadium}>{m.stadium}</Text>
                  {m.channel ? (
                    <View style={styles.channelBox}>
                      <Ionicons name="tv-outline" size={14} color="#6bbe92" />
                      <Text style={styles.channelText}>{m.channel}</Text>
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }} />
                  <TouchableOpacity>
                    <Ionicons name="notifications-outline" size={18} color="#6bbe92" />
                  </TouchableOpacity>
                  <TouchableOpacity style={{ marginLeft: 12 }}>
                    <Ionicons name="share-social-outline" size={18} color="#6bbe92" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
        ListEmptyComponent={
          <View style={{ alignItems: "center", marginTop: 40 }}>
            <Text style={{ color: "#999", fontSize: 16 }}>
              {search.trim()
                ? "Không tìm thấy kết quả phù hợp."
                : "Không có trận đấu nào cho ngày này."}
            </Text>
          </View>
        }
      />

      {/* Filter Panel */}
      <Modal
        visible={showFilter}
        animationType="slide"
        transparent
        statusBarTranslucent
        presentationStyle="overFullScreen"
        onRequestClose={() => setShowFilter(false)}
      >
        <Pressable style={styles.filterOverlay} onPress={() => setShowFilter(false)}>
          <Pressable
            style={[styles.filterPanel, { paddingBottom: Math.max(20, 20 + insets.bottom) }]}
            onPress={() => { /* prevent overlay close when interacting inside */ }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <TouchableOpacity onPress={() => setShowFilter(false)} style={{ marginRight: 12 }}>
                <Ionicons name="arrow-back" size={24} color="#6bbe92" />
              </TouchableOpacity>
              <Text style={styles.filterTitle}>Bộ Lọc Nâng Cao</Text>
            </View>
            {/* Các nhóm lọc demo */}
            <Text style={styles.filterGroupTitle}>MỐC THỜI GIAN</Text>
            <View style={styles.filterGroupRow}>
              {[
                { key: "today", label: "Hôm Nay" },
                { key: "tomorrow", label: "Ngày Mai" },
                { key: "week", label: "Tuần Này" },
                { key: "custom", label: "Lịch Tùy Chọn" },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.filterChip, timePreset === opt.key && styles.filterChipActive]}
                  onPress={() => {
                    const newPreset = opt.key as any;
                    setTimePreset(newPreset);
                    
                    // ✅ Force state update để highlight ngay lập tức
                    if (newPreset === "today") {
                      setSelectedDate(datasetToday);
                    } else if (newPreset === "tomorrow") {
                      setSelectedDate(datasetTomorrow);
                    } else if (newPreset === "week") {
                      // Với week, force một state update để trigger re-render
                      // Điều này đảm bảo highlight xuất hiện ngay lập tức
                      setSelectedDate(current => current);
                    }
                    // "custom" giữ nguyên selectedDate hiện tại
                  }}
                >
                  <Text style={timePreset === opt.key ? styles.filterChipTextActive : undefined}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.filterGroupTitle}>MÔN THỂ THAO</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {["Tất cả", "Bóng đá", "Cầu lông", "Bóng rổ", "Tennis", "Bóng chuyền"].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.filterChip, selectedSport === s && styles.filterChipActive]}
                  onPress={() => setSelectedSport(s)}
                >
                  <Text style={selectedSport === s ? styles.filterChipTextActive : undefined}>{s}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={styles.filterGroupTitle}>LOẠI GIẢI ĐẤU</Text>
            <View style={styles.filterGroupRow}>
              {["Tất cả", "Trong nước", "Quốc tế"].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.filterChip, selectedScope === (s as any) && styles.filterChipActive]}
                  onPress={() => setSelectedScope(s as any)}
                >
                  <Text style={selectedScope === (s as any) ? styles.filterChipTextActive : undefined}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.filterGroupTitle}>GIẢI ĐẤU CỤ THỂ</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="Tìm giải đấu..."
              value={leagueFilter}
              onChangeText={setLeagueFilter}
            />
            <Text style={styles.filterGroupTitle}>ĐỊA ĐIỂM/KHU VỰC</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="Chọn khu vực..."
              value={regionFilter}
              onChangeText={setRegionFilter}
            />
            <View style={{ flexDirection: "row", marginTop: 24 }}>
              <TouchableOpacity style={styles.applyBtn} onPress={() => setShowFilter(false)}>
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Áp dụng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={() => {
                  setTimePreset("none");
                  setSelectedDate(datasetToday); // ✅ Reset về ngày hôm nay
                  setSelectedSport("Tất cả");
                  setSelectedScope("Tất cả");
                  setLeagueFilter("");
                  setRegionFilter("");
                }}
              >
                <Text style={{ color: "#6bbe92", fontWeight: "700", fontSize: 16 }}>Đặt lại</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: Platform.OS === "android" ? 36 : 48,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    elevation: 4,
    shadowColor: "#6bbe92",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  headerIcon: {
    padding: 6,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    fontFamily: SANS_SERIF,
    flex: 1,
    textAlign: "left",
    marginLeft: 2,
  },
  searchBarWrap: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#e6f2ec",
  },
  searchBar: {
    ...Platform.select({
      android: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#f3f7f5",
        borderRadius: 18,
        paddingHorizontal: 12,
        paddingVertical: 8,
      },
      ios: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#ffffff",
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 16,
        shadowColor: "#000",
        shadowOffset: {
          width: 0,
          height: 2,
        },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        borderWidth: 1,
        borderColor: "#f0f0f0",
      },
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: SANS_SERIF,
    color: "#222",
  },
  dateTag: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: "#f3f7f5",
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 4,
  },
  dateTagActive: {
    backgroundColor: "#6bbe92",
  },
  dateTagText: {
    color: "#222",
    fontWeight: "500",
    fontFamily: SANS_SERIF,
    fontSize: 13,
  },
  dateTagTextActive: {
    color: "#fff",
    fontWeight: "700",
  },
  dayTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#222",
    marginTop: 18,
    marginBottom: 4,
    fontFamily: SANS_SERIF,
  },
  typeTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6bbe92",
    marginBottom: 8,
    fontFamily: SANS_SERIF,
  },
  matchCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
    shadowColor: "#6bbe92",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  leagueName: {
    fontWeight: "700",
    color: "#444",
    fontSize: 14,
    fontFamily: SANS_SERIF,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#6bbe92",
    marginHorizontal: 8,
  },
  matchTime: {
    fontWeight: "700",
    color: "#222",
    fontSize: 15,
    fontFamily: SANS_SERIF,
  },
  status: {
    fontWeight: "700",
    fontSize: 13,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
    fontFamily: SANS_SERIF,
  },
  statusLive: {
    backgroundColor: "#ff5252",
    color: "#fff",
  },
  statusUpcoming: {
    backgroundColor: "#e6f2ec",
    color: "#6bbe92",
  },
  statusFinished: {
    backgroundColor: "#e0e0e0",
    color: "#222",
  },
  teamsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 8,
  },
  teamInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  teamLogo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#e6f2ec",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  teamName: {
    fontWeight: "600",
    fontSize: 15,
    color: "#222",
    fontFamily: SANS_SERIF,
    flexShrink: 1,
    // prevent wrapping so long names are truncated instead of pushing layout
    includeFontPadding: false,
  },
  score: {
    fontWeight: "700",
    fontSize: 14,
    color: "#6bbe92",
    marginHorizontal: 12,
    width: 64,
    textAlign: "center",
    fontFamily: SANS_SERIF,
  },
  matchMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  stadium: {
    color: "#888",
    fontSize: 13,
    fontFamily: SANS_SERIF,
    marginRight: 8,
  },
  channelBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e6f2ec",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  channelText: {
    color: "#6bbe92",
    fontSize: 13,
    marginLeft: 4,
    fontFamily: SANS_SERIF,
  },
  filterOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.18)",
    justifyContent: "flex-end",
  },
  filterPanel: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    minHeight: "60%",
    elevation: 8,
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#222",
    fontFamily: SANS_SERIF,
  },
  filterGroupTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6bbe92",
    marginTop: 12,
    marginBottom: 6,
    fontFamily: SANS_SERIF,
  },
  filterGroupRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 8,
  },
  filterChip: {
    backgroundColor: "#f3f7f5",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  filterChipActive: {
    backgroundColor: "#6bbe92",
  },
  filterChipTextActive: {
    color: "#fff",
    fontWeight: "700",
  },
  filterInput: {
    backgroundColor: "#f3f7f5",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: SANS_SERIF,
    marginBottom: 8,
    color: "#222",
  },
  applyBtn: {
    flex: 1,
    backgroundColor: "#6bbe92",
    borderRadius: 16,
    alignItems: "center",
    paddingVertical: 12,
    marginRight: 8,
  },
  resetBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#6bbe92",
    borderRadius: 16,
    alignItems: "center",
    paddingVertical: 12,
    marginLeft: 8,
    backgroundColor: "#fff",
  },
});