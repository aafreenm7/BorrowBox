import { useEffect, useState } from 'react';
import {
  BorrowActivity,
  ChatThread,
  ItemCategory,
  LendActivity,
  ListingItem,
  NotificationItem,
  PeerReview,
  ScreenRoute,
  WantedRequest,
} from './types';
import {
  INITIAL_BORROWS,
  INITIAL_CHAT_THREADS,
  INITIAL_LENDS,
  INITIAL_LISTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_REVIEWS,
  INITIAL_WANTED_REQUESTS,
} from './data/seedData';
import { AppShell } from './components/AppShell';
import { DashboardScreen } from './components/DashboardScreen';
import { BrowseScreen } from './components/BrowseScreen';
import { ListingDetailsScreen } from './components/ListingDetailsScreen';
import { CreateListingScreen } from './components/CreateListingScreen';
import { WantedBoardScreen } from './components/WantedBoardScreen';
import { MyAccountScreen } from './components/MyAccountScreen';
import { ChatDrawer } from './components/ChatDrawer';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [route, setRoute] = useState<ScreenRoute>('home-dashboard');
  const [previousRoute, setPreviousRoute] =
    useState<ScreenRoute>('home-dashboard');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('campus-east');

  const [listings, setListings] = useState<ListingItem[]>(() =>
    loadStored('bb_listings_v1', INITIAL_LISTINGS)
  );
  const [wantedRequests, setWantedRequests] = useState<WantedRequest[]>(() =>
    loadStored('bb_wanted_v1', INITIAL_WANTED_REQUESTS)
  );
  const [borrows, setBorrows] = useState<BorrowActivity[]>(() =>
    loadStored('bb_borrows_v1', INITIAL_BORROWS)
  );
  const [lends, setLends] = useState<LendActivity[]>(() =>
    loadStored('bb_lends_v1', INITIAL_LENDS)
  );
  const [reviews] = useState<PeerReview[]>(INITIAL_REVIEWS);
  const [savedIds, setSavedIds] = useState<string[]>(() =>
    loadStored('bb_saved_v1', ['ti-84-plus-ce'])
  );
  const [chatThreads, setChatThreads] = useState<Record<string, ChatThread>>(
    () => loadStored('bb_chats_v1', INITIAL_CHAT_THREADS)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [smsReminders, setSmsReminders] = useState<boolean>(true);

  // Browse & Detail Screen State
  const [browseSearch, setBrowseSearch] = useState<string>('');
  const [browseCategory, setBrowseCategory] = useState<ItemCategory | 'All'>(
    'All'
  );
  const [browseMapOpen, setBrowseMapOpen] = useState<boolean>(false);
  const [selectedListingId, setSelectedListingId] = useState<string>(
    INITIAL_LISTINGS[0].id
  );
  const [openRequestOnDetail, setOpenRequestOnDetail] = useState<boolean>(false);
  const [wantedPostModalOpen, setWantedPostModalOpen] =
    useState<boolean>(false);

  // Active Chat Peer
  const [activeChatPeerId, setActiveChatPeerId] = useState<string | null>(null);

  // Toast State
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('bb_listings_v1', JSON.stringify(listings));
      localStorage.setItem('bb_wanted_v1', JSON.stringify(wantedRequests));
      localStorage.setItem('bb_borrows_v1', JSON.stringify(borrows));
      localStorage.setItem('bb_lends_v1', JSON.stringify(lends));
      localStorage.setItem('bb_saved_v1', JSON.stringify(savedIds));
      localStorage.setItem('bb_chats_v1', JSON.stringify(chatThreads));
    } catch {
      // ignore storage quota issues
    }
  }, [listings, wantedRequests, borrows, lends, savedIds, chatThreads]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((current) => (current === msg ? null : current));
    }, 3200);
  };

  const navigateTo = (nextRoute: ScreenRoute) => {
    if (nextRoute !== route) {
      if (nextRoute === 'listing-details' || nextRoute === 'lend-post') {
        setPreviousRoute(route);
      }
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    const target =
      previousRoute === route ||
      previousRoute === 'listing-details' ||
      previousRoute === 'lend-post'
        ? 'home-dashboard'
        : previousRoute;
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSave = (id: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      showToast(
        exists
          ? 'Listing removed from your watchlist.'
          : 'Listing saved to your campus watchlist.'
      );
      return next;
    });
  };

  const handleOpenListing = (
    item: ListingItem,
    openRequestModal = false
  ) => {
    setSelectedListingId(item.id);
    setOpenRequestOnDetail(openRequestModal);
    navigateTo('listing-details');
  };

  const handleSearchFromDashboard = (query: string) => {
    setBrowseSearch(query);
    setBrowseCategory('All');
    setBrowseMapOpen(false);
    navigateTo('browse-catalog');
  };

  const handleSelectCategoryFromDashboard = (cat: ItemCategory | 'All') => {
    setBrowseCategory(cat);
    setBrowseSearch('');
    setBrowseMapOpen(false);
    navigateTo('browse-catalog');
  };

  const handleOpenMapView = () => {
    setBrowseCategory('All');
    setBrowseMapOpen(true);
    navigateTo('browse-catalog');
  };

  const handleOpenPostWanted = () => {
    setWantedPostModalOpen(true);
    navigateTo('wanted-board');
  };

  const openChatThread = (
    peerId: string,
    peerName: string,
    peerSubtitle: string,
    peerInitials: string,
    itemContext?: string,
    peerAvatar?: string
  ) => {
    setChatThreads((prev) => {
      if (prev[peerId]) {
        return {
          ...prev,
          [peerId]: {
            ...prev[peerId],
            itemContext: itemContext || prev[peerId].itemContext,
          },
        };
      }
      return {
        ...prev,
        [peerId]: {
          peerId,
          peerName,
          peerSubtitle,
          peerInitials,
          peerAvatar,
          itemContext,
          messages: [
            {
              id: `init-${Date.now()}`,
              sender: 'peer',
              text: `Hi Maya! Let me know what time works best on campus for ${
                itemContext || 'the handover'
              }.`,
              time: 'Just now',
            },
          ],
        },
      };
    });
    setActiveChatPeerId(peerId);
  };

  const handleSendMessage = (peerId: string, text: string) => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });

    setChatThreads((prev) => {
      const existing = prev[peerId];
      if (!existing) return prev;
      return {
        ...prev,
        [peerId]: {
          ...existing,
          messages: [
            ...existing.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'me',
              text,
              time: nowTime,
            },
          ],
        },
      };
    });

    // Friendly confirmation reply from peer
    setTimeout(() => {
      setChatThreads((prev) => {
        const existing = prev[peerId];
        if (!existing) return prev;
        return {
          ...prev,
          [peerId]: {
            ...existing,
            messages: [
              ...existing.messages,
              {
                id: `reply-${Date.now()}`,
                sender: 'peer',
                text: 'Sounds good! See you at the campus handover spot—just ping me when you arrive.',
                time: 'Just now',
              },
            ],
          },
        };
      });
    }, 900);
  };

  const handleSubmitBorrowRequest = ({
    listing,
    pickupSpot,
    durationDays,
    pickupSlot,
    note,
  }: {
    listing: ListingItem;
    pickupSpot: string;
    durationDays: number;
    pickupSlot: string;
    note: string;
  }) => {
    const newBorrow: BorrowActivity = {
      id: `borrow-${Date.now()}`,
      listingId: listing.id,
      title: listing.title,
      image: listing.image,
      lenderName: listing.lender.shortName,
      lenderLocation: listing.lender.campusZone,
      dueLabel: `Requested ${durationDays}d · ${pickupSlot}`,
      pickupHub: pickupSpot,
      stage: 'picked_up',
    };
    setBorrows((prev) => [newBorrow, ...prev]);
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}`,
        title: `Request sent to ${listing.lender.shortName}`,
        body: `${listing.title} · Pickup at ${pickupSpot} (${pickupSlot}).`,
        time: 'Just now',
        unread: true,
        targetRoute: 'my-box-account',
      },
      ...prev,
    ]);

    if (note.trim()) {
      openChatThread(
        listing.lender.id,
        listing.lender.name,
        listing.lender.yearMajor,
        listing.lender.initials,
        listing.title,
        listing.lender.avatar
      );
      handleSendMessage(listing.lender.id, note.trim());
      setActiveChatPeerId(null);
    }

    showToast(
      `Request sent to ${listing.lender.shortName}! Added to your Active Borrows.`
    );
  };

  const handlePublishListing = (newListing: ListingItem) => {
    setListings((prev) => [newListing, ...prev]);
    setSelectedListingId(newListing.id);
    setOpenRequestOnDetail(false);
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}`,
        title: 'Listing published live',
        body: `${newListing.title} is now visible to verified UC Berkeley peers.`,
        time: 'Just now',
        unread: true,
        targetRoute: 'listing-details',
      },
      ...prev,
    ]);
    showToast(`Published "${newListing.title}" to UC Berkeley feed!`);
    setRoute('listing-details');
  };

  const handleAddWantedRequest = (req: WantedRequest) => {
    setWantedRequests((prev) => [req, ...prev]);
    showToast('Your study request is now live on the Wanted Board!');
  };

  const handleToggleWantedBookmark = (id: string) => {
    setWantedRequests((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, isBookmarked: !r.isBookmarked } : r
      )
    );
  };

  const handleOfferLendToWanted = (req: WantedRequest) => {
    setWantedRequests((prev) =>
      prev.map((r) => (r.id === req.id ? { ...r, offeredByMe: true } : r))
    );
    openChatThread(
      req.id,
      req.requesterName,
      req.requesterMeta,
      req.requesterInitials,
      req.title,
      req.requesterAvatar
    );
    showToast(`Connecting you with ${req.requesterName}! Direct chat opened.`);
  };

  const handleRequestExtension = (borrowId: string) => {
    setBorrows((prev) =>
      prev.map((b) =>
        b.id === borrowId
          ? {
              ...b,
              dueLabel: 'Extended +2 days (Pending peer OK)',
              extendedDays: (b.extendedDays || 0) + 2,
            }
          : b
      )
    );
    showToast('2-day extension request sent to lender.');
  };

  const handleCompleteReturn = (borrowId: string) => {
    const target = borrows.find((b) => b.id === borrowId);
    setBorrows((prev) => prev.filter((b) => b.id !== borrowId));
    showToast(
      `Return confirmed for ${
        target?.title || 'item'
      }! Your Trust Score remains 98%.`
    );
  };

  const handleToggleListingPause = (listingId: string) => {
    setListings((prev) =>
      prev.map((item) =>
        item.id === listingId
          ? {
              ...item,
              availabilityStatus:
                item.availabilityStatus === 'paused' ? 'available' : 'paused',
            }
          : item
      )
    );
    showToast('Listing availability updated.');
  };

  const selectedListing =
    listings.find((l) => l.id === selectedListingId) || listings[0];
  const myListings = listings.filter((l) => l.isOwnerMaya);

  return (
    <>
      <AppShell
        currentRoute={route}
        onNavigate={navigateTo}
        onBack={handleBack}
        stackTitle={
          route === 'listing-details'
            ? 'Item Detail'
            : route === 'lend-post'
            ? 'Lend Post'
            : undefined
        }
        selectedZoneId={selectedZoneId}
        onSelectZone={(zoneId) => {
          setSelectedZoneId(zoneId);
          showToast('Campus handover zone updated.');
        }}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
        }
        onClickNotification={(notif) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
          );
          if (notif.targetRoute) {
            navigateTo(notif.targetRoute);
          }
        }}
      >
        {route === 'home-dashboard' && (
          <DashboardScreen
            listings={listings}
            savedIds={savedIds}
            activeBorrowCount={borrows.length}
            activeLendCount={lends.length}
            urgentRequestCount={
              wantedRequests.filter((r) => r.isUrgent).length
            }
            onToggleSave={handleToggleSave}
            onNavigate={navigateTo}
            onSearchSubmit={handleSearchFromDashboard}
            onSelectCategory={handleSelectCategoryFromDashboard}
            onOpenListing={handleOpenListing}
            onOpenMapView={handleOpenMapView}
            onOpenPostWanted={handleOpenPostWanted}
          />
        )}

        {route === 'browse-catalog' && (
          <BrowseScreen
            listings={listings}
            savedIds={savedIds}
            searchQuery={browseSearch}
            onSearchChange={setBrowseSearch}
            selectedCategory={browseCategory}
            onSelectCategory={setBrowseCategory}
            mapViewOpen={browseMapOpen}
            onToggleMapView={setBrowseMapOpen}
            onToggleSave={handleToggleSave}
            onOpenListing={handleOpenListing}
          />
        )}

        {route === 'listing-details' && (
          <ListingDetailsScreen
            key={`${selectedListing.id}-${openRequestOnDetail}`}
            listing={selectedListing}
            isSaved={savedIds.includes(selectedListing.id)}
            initialOpenRequest={openRequestOnDetail}
            onToggleSave={handleToggleSave}
            onOpenChat={(item) =>
              openChatThread(
                item.lender.id,
                item.lender.name,
                item.lender.yearMajor,
                item.lender.initials,
                item.title,
                item.lender.avatar
              )
            }
            onSubmitBorrowRequest={handleSubmitBorrowRequest}
            onShowToast={showToast}
          />
        )}

        {route === 'lend-post' && (
          <CreateListingScreen
            onPublish={handlePublishListing}
            onSaveDraftToast={() =>
              showToast('Draft saved locally to your BorrowBox.')
            }
          />
        )}

        {route === 'wanted-board' && (
          <WantedBoardScreen
            requests={wantedRequests}
            postModalOpen={wantedPostModalOpen}
            onOpenPostModal={setWantedPostModalOpen}
            onAddRequest={handleAddWantedRequest}
            onToggleBookmark={handleToggleWantedBookmark}
            onOfferLend={handleOfferLendToWanted}
            onMessageRequester={(req) =>
              openChatThread(
                req.id,
                req.requesterName,
                req.requesterMeta,
                req.requesterInitials,
                req.title,
                req.requesterAvatar
              )
            }
          />
        )}

        {route === 'my-box-account' && (
          <MyAccountScreen
            borrows={borrows}
            lends={lends}
            myListings={myListings}
            reviews={reviews}
            smsReminders={smsReminders}
            onToggleSmsReminders={() => {
              setSmsReminders((v) => !v);
              showToast(
                smsReminders
                  ? 'SMS return reminders paused.'
                  : 'SMS return reminders enabled.'
              );
            }}
            onRequestExtension={handleRequestExtension}
            onCompleteReturn={handleCompleteReturn}
            onToggleListingPause={handleToggleListingPause}
            onOpenListing={(item) => handleOpenListing(item, false)}
            onOpenChatForPeer={(peerName, subtitle, itemContext) =>
              openChatThread(
                peerName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
                peerName,
                subtitle,
                peerName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase(),
                itemContext
              )
            }
            onShowToast={showToast}
          />
        )}
      </AppShell>

      {/* Global Direct Peer Chat Drawer */}
      <ChatDrawer
        thread={activeChatPeerId ? chatThreads[activeChatPeerId] || null : null}
        onClose={() => setActiveChatPeerId(null)}
        onSendMessage={handleSendMessage}
      />

      {/* Global Toast Banner */}
      {toastMsg && (
        <div className="fixed top-20 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-50 pointer-events-none">
          <div className="p-3.5 rounded-xl bg-primary-container text-on-primary shadow-xl flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-emerald-400">
              check_circle
            </span>
            <span className="text-[13px] font-semibold flex-1">{toastMsg}</span>
          </div>
        </div>
      )}
    </>
  );
}
